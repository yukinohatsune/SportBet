package com.lycoris.controller.pub;

import com.lycoris.common.result.Result;
import com.lycoris.common.utils.Md5Utils;
import com.lycoris.service.impl.EmailService;
import com.lycoris.service.impl.TokenService;
import com.lycoris.entity.User;
import com.lycoris.dto.request.auth.EmailCodeRequestDTO;
import com.lycoris.dto.request.auth.ForgetPasswordResetDTO;
import com.lycoris.dto.request.auth.UserLoginDTO;
import com.lycoris.dto.request.auth.UserRegisterDTO;
import com.lycoris.dto.response.LoginUser;
import com.lycoris.service.RoleService;
import com.lycoris.service.UserService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.TimeUnit;

@Slf4j
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    @Autowired
    private UserService userService;
    @Autowired
    private RoleService roleService;
    @Autowired
    private EmailService emailService;
    @Autowired
    private TokenService tokenService;
    @Autowired
    private StringRedisTemplate redisTemplate;

    // 注册 - 获取邮箱验证码 (POST + body: 邮箱属 PII, 不进 URL, 避免写入日志/浏览器历史)
    @PostMapping("/email/code")
    public Result<Void> getEmailCode(@RequestBody @Valid EmailCodeRequestDTO dto) {
        // 1. 邮箱归一化 (统一小写, 与注册/登录/找回密码口径一致)
        String email = dto.getEmail().trim().toLowerCase(Locale.ROOT);

        // 2. 限流检查：同一邮箱1分钟内只能发送一次
        String rateLimitKey = "email:ratelimit:" + email;
        Boolean hasKey = redisTemplate.hasKey(rateLimitKey);
        if (Boolean.TRUE.equals(hasKey)) {
            return Result.error("操作过于频繁，请稍后再试");
        }

        // 3. 检查邮箱是否已被注册
        if (userService.isEmailExists(email)) {
            return Result.error("邮箱已被注册");
        }
        // 4. 生成6位随机验证码
        String code = String.format("%06d", new Random().nextInt(999999));
        // 5. 发送邮件
        String subject = "【Lycoris】您的注册验证码";
        String content = "您好！\n\n"
                + "欢迎注册 Lycoris，您的验证码是：" + code + "\n\n"
                + "验证码 5 分钟内有效，请尽快完成验证。\n"
                + "如非本人操作，请忽略本邮件，请勿将验证码告知他人。\n\n"
                + "Lycoris 团队";
        emailService.sendEmail(email, subject, content);

        // 6. 存入Redis，5分钟过期
        String codeKey = "email:code:" + email;
        redisTemplate.opsForValue().set(codeKey, code, 5, TimeUnit.MINUTES);

        // 7. 设置限流（60秒内不能重复发送）
        redisTemplate.opsForValue().set(rateLimitKey, "1", 60, TimeUnit.SECONDS);

        return Result.success("验证码已发送，请查收邮件", null);
    }

    // 注册
    @PostMapping("/register")
    public Result<Void> register(@RequestBody @Valid UserRegisterDTO dto) {
        // 1. 邮箱归一化, 与发送验证码时写入的 Redis key 口径保持一致
        String email = dto.getEmail().trim().toLowerCase(Locale.ROOT);
        // 2. 校验验证码
        String cacheCode = redisTemplate.opsForValue().get("email:code:" + email);
        if (!Objects.equals(cacheCode, dto.getCode())) {
            return Result.error("验证码错误或已过期");
        }
        // 3. 检查用户名是否存在
        Boolean result = userService.register(dto);
        if (!result) {
            return Result.error("注册失败");
        }

        // 4. 删除已使用的验证码（防止重用）
        redisTemplate.delete("email:code:" + email);
        return Result.success();
    }

    // 登录
    @PostMapping("/login")
    public Result<Map<String, Object>> login(@RequestBody @Valid UserLoginDTO dto) {
        // 1. 登录验证
        User user = userService.login(dto);
        if (user == null) {
            return Result.error("用户名或密码错误");
        }

        // 2. 查当前用户的角色码 (已放弃权限模型)
        List<String> roles = roleService.getRoleCodesByUserId(user.getId());

        // 3. 构建 LoginUser 写入 SecurityContext
        // 登录/过期时间由 TokenService.createToken 统一设置 (读 token.expireTime 配置), 此处不再重复赋值
        LoginUser loginUser = new LoginUser(user.getId(), user, roles);

        // 4. 生成 Token（LoginUser 存 Redis）
        String token = tokenService.createToken(loginUser);

        // 5. 返回结果
        Map<String, Object> data = new HashMap<>();
        data.put("token", token);
        data.put("userId", user.getId().toString());
        data.put("username", user.getUsername());
        data.put("roles", roles);
        return Result.success(data);
    }

    /**找回密码流程 (仅凭邮箱, 用户无需记住用户名)
     * email 获取验证码
     * email + code + newPassword + confirmPassword 重置密码
     */
    @PostMapping("/forget-password/send-code")
    public Result<Void> sendForgetCode(@RequestBody @Valid EmailCodeRequestDTO dto) {
        String email = dto.getEmail().trim().toLowerCase(Locale.ROOT);
        // 1. 限流检查
        String rateLimitKey = "forget:ratelimit:" + email;
        Boolean hasKey = redisTemplate.hasKey(rateLimitKey);
        if (Boolean.TRUE.equals(hasKey)) {
            return Result.error("操作过于频繁，请稍后再试");
        }

        // 2. 按邮箱定位用户; 无论邮箱是否存在都返回同一文案并同样限流, 防止账号枚举
        User user = userService.getUserByEmail(email);
        redisTemplate.opsForValue().set(rateLimitKey, "1", 60, TimeUnit.SECONDS);
        if (user == null) {
            return Result.success("如果该邮箱已注册，验证码已发送，请查收邮件", null);
        }

        // 3. 生成验证码
        String code = String.format("%06d", new Random().nextInt(999999));

        // 4. 发送邮件
        String subject = "【Lycoris】忘记密码验证码";
        String content = String.format(
                "您好，%s！\n\n您正在使用忘记密码功能，您的验证码是：%s\n\n" +
                        "验证码 5 分钟内有效，请尽快完成验证。\n" +
                        "如非本人操作，请忽略本邮件，请注意账户安全。\n\n" +
                        "Lycoris 团队",
                user.getUsername(), code
        );
        emailService.sendEmail(email, subject, content);

        // 5. 保存验证码 (key 仅凭邮箱, 5分钟有效)
        String codeKey = "forget:code:" + email;
        redisTemplate.opsForValue().set(codeKey, code, 5, TimeUnit.MINUTES);

        log.info("用户 {} 请求忘记密码验证码，邮箱: {}", user.getUsername(), email);
        return Result.success("如果该邮箱已注册，验证码已发送，请查收邮件", null);
    }
    /**
     * 忘记密码 - 重置密码
     */
    @PostMapping("/forget-password/reset")
    public Result<Void> resetForgetPassword(@RequestBody @Valid ForgetPasswordResetDTO dto) {
        // 1. 业务校验
        dto.check();

        String email = dto.getEmail().trim().toLowerCase(Locale.ROOT);

        // 2. 验证验证码 (不存在/过期/错误统一文案, 不暴露账号是否存在)
        String codeKey = "forget:code:" + email;
        String cachedCode = redisTemplate.opsForValue().get(codeKey);
        if (!StringUtils.hasText(cachedCode) || !cachedCode.equals(dto.getCode())) {
            return Result.error("验证码错误或已过期，请重新获取");
        }

        // 3. 按邮箱定位用户
        User user = userService.getUserByEmail(email);
        if (user == null) {
            return Result.error("验证码错误或已过期，请重新获取");
        }

        // 4. 检查新密码是否与旧密码相同
        if (Md5Utils.matches(dto.getNewPassword(), user.getPassword())) {
            return Result.error("新密码不能与旧密码相同");
        }

        // 5. 重置密码
        boolean success = userService.resetPasswordByEmail(email, dto.getNewPassword());
        if (!success) {
            return Result.error("重置密码失败，请稍后重试");
        }

        // 6. 删除已使用的验证码
        redisTemplate.delete(codeKey);

        // 7. 强制该用户所有设备下线
        tokenService.forceLogout(user.getId());

        log.info("用户 {} 通过邮箱 {} 重置密码成功", user.getUsername(), email);

        return Result.success("密码重置成功，请使用新密码登录", null);
    }
}
