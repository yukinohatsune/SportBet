package com.lycoris.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.lycoris.entity.User;
import org.apache.ibatis.annotations.Mapper;

/**
 * 用户 Mapper
 * 基本 CRUD 与条件查询全部由 MyBatis-Plus BaseMapper / IService 提供,
 * 因此无对应的 XML 文件
 * @Entity com.lycoris.entity.User
 */
@Mapper
public interface UserMapper extends BaseMapper<User> {
}
