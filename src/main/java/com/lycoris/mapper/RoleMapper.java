package com.lycoris.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lycoris.entity.Role;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 角色 Mapper
 * @Entity com.lycoris.entity.Role
 */
@Mapper
public interface RoleMapper extends BaseMapper<Role> {

    /** 查询某用户拥有的所有角色实体 */
    List<Role> selectRolesByUserId(@Param("userId") Long userId);

    /** 查询某用户拥有的所有角色编码 (登录时给 LoginUser 用) */
    List<String> selectRoleCodesByUserId(@Param("userId") Long userId);

    /** 查询所有角色编码 */
    List<String> selectAllRoleCodes();
}
