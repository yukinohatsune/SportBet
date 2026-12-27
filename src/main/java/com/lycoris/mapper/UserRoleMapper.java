package com.lycoris.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lycoris.entity.UserRole;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Collection;
import java.util.List;

/**
 * 用户角色关联 Mapper
 * @Entity com.lycoris.entity.UserRole
 */
@Mapper
public interface UserRoleMapper extends BaseMapper<UserRole> {

    List<Long> selectRoleIdsByUserId(@Param("userId") Long userId);

    /** 单个用户的所有角色关联清空 (给用户删角色 / 删除用户时级联用) */
    int deleteByUserId(@Param("userId") Long userId);

    /** 批量用户的所有角色关联清空 (批量删除用户时级联用) */
    int deleteByUserIds(@Param("userIds") Collection<Long> userIds);

    /** 某个角色的所有用户关联清空 (删除角色时级联用) */
    int deleteByRoleId(@Param("roleId") Long roleId);
}
