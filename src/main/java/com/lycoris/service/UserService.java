package com.lycoris.service;

import com.baomidou.mybatisplus.extension.service.IService;
import com.lycoris.dto.request.UserAddDTO;
import com.lycoris.dto.request.auth.UserLoginDTO;
import com.lycoris.dto.request.auth.UserRegisterDTO;
import com.lycoris.entity.User;

import java.util.Collection;
import java.util.List;

/**
 * 用户 Service
 * @Entity com.lycoris.entity.User
 */
public interface UserService extends IService<User> {

    /** 注册 */
    Boolean register(UserRegisterDTO dto);

    /** 后台新增用户 (默认密码 123456, 并分配 normal 角色, 同一事务) */
    boolean createUserWithDefaultRole(UserAddDTO dto);

    /** 登录 */
    User login(UserLoginDTO dto);

    /** 给用户重新分配角色 (先清空旧关联, 再插入新关联, 同一事务) */
    boolean assignRoles(Long userId, List<Long> roleIds);

    /** 查询用户当前所有角色 ID */
    List<Long> getUserRoleIds(Long userId);

    /** 批量填充角色名称列表 (列表接口展示用, 非表字段) */
    void fillRoleNames(List<User> users);

    /** 用户名是否已存在 */
    Boolean isUsernameExists(String username);

    /** 邮箱是否已存在 */
    Boolean isEmailExists(String email);

    /** 修改密码 (需要旧密码) */
    boolean resetPassword(Long id, String oldPassword, String newPassword);

    /** 通过邮箱定位用户 (邮箱唯一, 找回密码用) */
    User getUserByEmail(String email);

    /** 找回密码: 通过邮箱重置密码 */
    boolean resetPasswordByEmail(String email, String newPassword);

    /** 启用/禁用账号; 禁用(status=0)时同时踢掉该用户已签发会话 */
    boolean changeStatus(Long id, Integer status);

    /** 禁用账号 */
    boolean disable(Long id);

    /**
     * 删除用户并级联清理 sys_user_role 关联
     * 因项目已放弃外键约束, 需要在 Service 层显式保证不出现孤儿数据
     */
    boolean removeCascade(Long userId);

    /** 批量删除用户并级联清理 sys_user_role 关联 */
    boolean removeBatchCascade(Collection<Long> userIds);
}
