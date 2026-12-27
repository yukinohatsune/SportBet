package com.lycoris.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 添加/编辑角色入参
 * 已删除: level 字段 (不再有角色层级)
 */
@Data
public class RoleAddDTO {

    /**
     * 角色名称: 超管/管理员/普通用户
     */
    @NotBlank(message = "角色名称不能为空")
    @Size(max = 50, message = "角色名称长度不能超过50")
    private String roleName;

    /**
     * 角色编码: super/admin/normal
     */
    @NotBlank(message = "角色编码不能为空")
    @Size(max = 50, message = "角色编码长度不能超过50")
    private String roleCode;

    /**
     * 角色描述
     */
    @Size(max = 200, message = "描述长度不能超过200")
    private String description;
}

