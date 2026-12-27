package com.lycoris.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.lycoris.entity.Role;

import java.util.List;

/**
 * 角色 Service
 * @Entity com.lycoris.entity.Role
 */
public interface RoleService extends IService<Role> {

    /** 通过角色编码获取角色 ID (注册时给新用户分配默认角色用) */
    Long getRoleIdByCode(String roleCode);

    /** 查询某用户拥有的所有角色编码 (登录时给 LoginUser 用) */
    List<String> getRoleCodesByUserId(Long userId);

    /**
     * 删除角色并级联清理 sys_user_role 关联
     * 因项目已放弃外键约束, 需要在 Service 层显式保证不出现孤儿数据
     */
    boolean removeCascade(Long roleId);
}
