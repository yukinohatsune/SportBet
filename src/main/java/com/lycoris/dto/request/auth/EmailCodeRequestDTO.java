package com.lycoris.dto.request.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

// 通用邮箱验证码请求体 (注册验证码 / 忘记密码验证码共用)
// 虽然只有一个字段, 仍保留 DTO: 邮箱属 PII 不进 URL, 且可用 @Valid 触发统一校验
@Data
public class EmailCodeRequestDTO {
    @NotBlank(message = "邮箱不能为空")
    @Email(message = "邮箱格式不正确")
    private String email;
}
