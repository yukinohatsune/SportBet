package com.lycoris.entity;

import com.baomidou.mybatisplus.annotation.FieldFill;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 用户角色关联表
 * 联合主键 (user_id, role_id), MyBatis-Plus 不支持联合 @TableId, 此处不加标注
 * @TableName sys_user_role
 */
@Data
@TableName("sys_user_role")
public class UserRole implements Serializable {

    private Long userId;

    private Long roleId;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
