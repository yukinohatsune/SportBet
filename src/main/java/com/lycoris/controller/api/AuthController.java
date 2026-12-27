package com.lycoris.controller.api;

import com.lycoris.common.result.Result;
import com.lycoris.common.utils.Md5Utils;
import com.lycoris.service.impl.EmailService;
import com.lycoris.service.impl.TokenService;
import com.lycoris.entity.User;
import com.lycoris.dto.request.ForgetPasswordRequestDTO;
import com.lycoris.dto.request.ForgetPasswordResetDTO;
import com.lycoris.dto.request.UserLoginDTO;
import com.lycoris.dto.request.UserRegisterDTO;
import com.lycoris.dto.response.LoginUser;
import com.lycoris.service.RoleService;
import com.lycoris.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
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

    // 获取邮箱验证码
    @GetMapping("/email/code")
    public Result<Void> getEmailCode(@RequestParam @Email String email) {
        // 1. 参数校验
        if (!StringUtils.hasText(email)) {
            return Result.error("邮箱不能为空");
        }

        // 2. 限流检查：同一邮箱1分钟内只能发送一次
        String rateLimitKey = "email:ratelimit:" + email;
        Boolean hasKey = redisTemplate.hasKey(rateLimitKey);
        if (Boolean.TRUE.equals(hasKey)) {
            return Result.error("操作过于频繁，请稍后再试");
        }

        // 2. 检查邮箱是否已被注册
        if (userService.isEmailExists(email)) {
            return Result.error("邮箱已被注册");
        }
        // 3. 生成6位随机验证码
        String code = String.format("%06d", new Random().nextInt(999999));
        // 4. 发送邮件
        String subject = "【Lycoris】您的注册验证码";
        String content = "您好！\n\n"
                + "欢迎注册 Lycoris，您的验证码是：" + code + "\n\n"
                + "验证码 5 分钟内有效，请尽快完成验证。\n"
                + "如非本人操作，请忽略本邮件，请勿将验证码告知他人。\n\n"
                + "Lycoris 团队";
        emailService.sendEmail(email, subject, content);

        // 5. 存入Redis，5分钟过期
        String codeKey = "email:code:" + email;
        redisTemplate.opsForValue().set(codeKey, code, 5, TimeUnit.MINUTES);

        // 6. 设置限流（60秒内不能重复发送）
        redisTemplate.opsForValue().set(rateLimitKey, "1", 60, TimeUnit.SECONDS);

        return Result.success("验证码已发送，请查收邮件", null);
    }

    // 注册
    @PostMapping("/register")
    public Result<Void> register(@RequestBody @Valid UserRegisterDTO dto) {
        // 1.校验验证码
        String cacheCode = redisTemplate.opsForValue().get("email:code:" + dto.getEmail());
        if (!Objects.equals(cacheCode, dto.getCode())) {
            return Result.error("验证码错误或已过期");
        }
        // 2. 检查用户名是否存在
        Boolean result = userService.register(dto);
        if (!result) {
            return Result.error("注册失败");
        }

        // 3. 删除已使用的验证码（防止重用）
        redisTemplate.delete("email:code:" + dto.getEmail());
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
        LoginUser loginUser = new LoginUser(user.getId(), user, roles);
        loginUser.setLoginTime(System.currentTimeMillis());
        loginUser.setExpireTime(System.currentTimeMillis() + 30L * 24 * 60 * 60 * 1000);

        // 4. 生成 Token（LoginUser 存 Redis）
        String token = tokenService.createToken(loginUser);

        // 5. 返回结果
        Map<String, Object> data = new HashMap<>();
        data.put("token", token);
        data.put("userId", user.getId());
        data.put("username", user.getUsername());
        data.put("roles", roles);
        return Result.success(data);
    }

    /**找回密码流程
     * username + email  获取  code邮箱验证码
     * username + email + code + newPassword + confirmPassword 重置密码

     * 忘记密码 - 发送验证码
     */
    @PostMapping("/forget-password/send-code")
    public Result<Void> sendForgetCode(@RequestBody @Valid ForgetPasswordRequestDTO dto) {
        // 1. 限流检查
        String rateLimitKey = "forget:ratelimit:" + dto.getEmail();
        Boolean hasKey = redisTemplate.hasKey(rateLimitKey);
        if (Boolean.TRUE.equals(hasKey)) {
            return Result.error("操作过于频繁，请稍后再试");
        }

        // 2. 验证用户名和邮箱是否匹配
        User user = userService.getUserByUsernameAndEmail(dto.getUsername(), dto.getEmail());
        if (user == null) {
            return Result.error("用户名与邮箱不匹配");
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
        emailService.sendEmail(dto.getEmail(), subject, content);

        // 5. 保存验证码（关联用户名，防止跨用户使用）
        String codeKey = "forget:code:" + dto.getUsername() + ":" + dto.getEmail();
        redisTemplate.opsForValue().set(codeKey, code, 5, TimeUnit.MINUTES);

        // 6. 设置限流
        redisTemplate.opsForValue().set(rateLimitKey, "1", 60, TimeUnit.SECONDS);

        log.info("用户 {} 请求忘记密码验证码，邮箱: {}", dto.getUsername(), dto.getEmail());
        return Result.success("验证码已发送，请查收邮件", null);
    }
    /**
     * 忘记密码 - 重置密码
     */
    @PostMapping("/forget-password/reset")
    public Result<Void> resetForgetPassword(@RequestBody @Valid ForgetPasswordResetDTO dto) {
        // 1. 业务校验
        dto.check();

        // 2. 验证用户名和邮箱是否匹配
        User user = userService.getUserByUsernameAndEmail(dto.getUsername(), dto.getEmail());
        if (user == null) {
            return Result.error("用户名与邮箱不匹配");
        }

        // 3. 验证验证码
        String codeKey = "forget:code:" + dto.getUsername() + ":" + dto.getEmail();
        String cachedCode = redisTemplate.opsForValue().get(codeKey);
        if (!StringUtils.hasText(cachedCode)) {
            return Result.error("验证码已过期，请重新获取");
        }
        if (!cachedCode.equals(dto.getCode())) {
            return Result.error("验证码错误");
        }

        // 4. 检查新密码是否与旧密码相同
        if (Md5Utils.matches(dto.getNewPassword(), user.getPassword())) {
            return Result.error("新密码不能与旧密码相同");
        }

        // 5. 重置密码
        boolean success = userService.resetPasswordByUsernameAndEmail(
                dto.getUsername(),
                dto.getEmail(),
                dto.getNewPassword()
        );

        if (!success) {
            return Result.error("重置密码失败，请稍后重试");
        }

        // 6. 删除已使用的验证码
        redisTemplate.delete(codeKey);

        // 7. 强制该用户所有设备下线
        tokenService.forceLogout(user.getId());

        log.info("用户 {} 通过忘记密码重置密码成功", dto.getUsername());

        return Result.success("密码重置成功，请使用新密码登录", null);
    }
}
