package com.lycoris.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.lycoris.entity.Role;
import com.lycoris.mapper.RoleMapper;
import com.lycoris.mapper.UserRoleMapper;
import com.lycoris.service.RoleService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 角色 Service 实现
 * @Entity com.lycoris.entity.Role
 */
@Service
@Transactional(rollbackFor = Exception.class)
public class RoleServiceImpl extends ServiceImpl<RoleMapper, Role> implements RoleService {

    @Autowired
    private RoleMapper roleMapper;
    @Autowired
    private UserRoleMapper userRoleMapper;

    @Override
    public Long getRoleIdByCode(String roleCode) {
        Role role = roleMapper.selectOne(
                new LambdaQueryWrapper<Role>()
                        .eq(Role::getRoleCode, roleCode)
                        .select(Role::getId)
        );
        return role == null ? null : role.getId();
    }

    @Override
    public List<String> getRoleCodesByUserId(Long userId) {
        return roleMapper.selectRoleCodesByUserId(userId);
    }

    /**
     * 删除角色并级联清理 sys_user_role 关联
     * 因项目已放弃外键约束, 这里显式在事务内保证不出现孤儿数据
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean removeCascade(Long roleId) {
        if (roleId == null) return false;
        userRoleMapper.deleteByRoleId(roleId);
        return roleMapper.deleteById(roleId) > 0;
    }
}
