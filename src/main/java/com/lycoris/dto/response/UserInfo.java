package com.lycoris.dto.response;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.ser.std.ToStringSerializer;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 当前登录用户信息 (对外返回)
 * 不含 avatar (头像已放弃), 不含 permissions (权限模型已放弃)
 */
@Data
public class UserInfo implements Serializable {
    @JsonSerialize(using = ToStringSerializer.class)
    private Long id;
    private String username;
    private String email;
    private Integer status;
    private List<String> roles;
    /** 注册时间 (个人中心展示) */
    private LocalDateTime createdAt;
}
