package com.lycoris.controller.api;

import com.lycoris.common.result.Result;
import com.lycoris.dto.request.PasswordResetDTO;
import com.lycoris.dto.response.LoginUser;
import com.lycoris.dto.response.UserInfo;
import com.lycoris.entity.User;
import com.lycoris.service.UserService;
import com.lycoris.service.impl.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

/**
 * 前台用户端接口
 * 只提供与"当前登录用户自己"相关的操作: 个人信息、登出、刷新Token、改密码
 * 已放弃: 头像上传 (无 avatar 字段)
 * 管理员的用户增删改查请见 com.lycoris.controller.admin.AdminUserController
 */
@Slf4j
@RestController
@RequestMapping("/api/users")
public class UserController {

    @Autowired
    private UserService userService;
    @Autowired
    private TokenService tokenService;

    // 获取当前登录用户信息
    @GetMapping("/info")
    public Result<UserInfo> info(HttpServletRequest request) {
        LoginUser loginUser = tokenService.getLoginUser(request);
        if (loginUser == null) {
            return Result.error(401, "未登录或登录已过期");
        }
        User user = userService.getById(loginUser.getId());
        if (user == null) {
            return Result.error("用户不存在");
        }
        UserInfo userInfo = new UserInfo();
        BeanUtils.copyProperties(user, userInfo);
        userInfo.setRoles(loginUser.getRoles());
        return Result.success(userInfo);
    }

    // 登出
    @PostMapping("/logout")
    public Result<Void> logout(HttpServletRequest request) {
        tokenService.logout(request);
        return Result.success("登出成功", null);
    }

    // 用户主动刷新 token
    @GetMapping("/refresh-token")
    public Result<Map<String, String>> refreshToken(HttpServletRequest request) {
        String oldToken = tokenService.getToken(request);
        if (!StringUtils.hasText(oldToken)) {
            return Result.error(401, "Token不存在");
        }
        LoginUser loginUser = tokenService.getLoginUser(request);
        if (loginUser == null) {
            return Result.error(401, "登录已过期");
        }
        String newToken = tokenService.createToken(loginUser);
        tokenService.logout(request);
        Map<String, String> data = new HashMap<>();
        data.put("token", newToken);
        return Result.success(data);
    }

    // 用户修改密码
    @PostMapping("/reset-password")
    public Result<Void> resetPassword(@RequestBody @Valid PasswordResetDTO dto, HttpServletRequest request) {
        dto.checkPassword();
        LoginUser loginUser = tokenService.getLoginUser(request);
        if (loginUser == null) {
            return Result.error(401, "请先登录");
        }
        boolean result = userService.resetPassword(
                loginUser.getId(),
                dto.getOldPassword(),
                dto.getNewPassword()
        );
        if (result) {
            // 强制用户重新登录
            tokenService.forceLogout(loginUser.getUser().getId());
            return Result.success("密码修改成功，请重新登录", null);
        }
        return Result.error("修改密码失败");
    }
}
