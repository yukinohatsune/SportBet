package com.lycoris.dto.request.auth;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UserLoginDTO {
    /**
     * 登录账号: 用户名或邮箱, 服务层按是否包含 @ 自动识别
     * JsonAlias 兼容旧字段名 username (含 art-design-pro 模板默认表单字段)
     */
    @JsonAlias("username")
    @NotBlank(message = "账号不能为空")
    @Size(min = 2, max = 100, message = "账号长度必须在2到100之间")
    private String account;

    @NotBlank(message = "密码不能为空")
    @Size(min = 6, max = 20, message = "密码长度必须在6到20之间")
    private String password;
}
