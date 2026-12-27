package com.lycoris.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.lycoris.common.converter.UserConverter;
import com.lycoris.common.exception.BusinessException;
import com.lycoris.common.utils.Md5Utils;
import com.lycoris.dto.request.UserAddDTO;
import com.lycoris.dto.request.auth.UserLoginDTO;
import com.lycoris.dto.request.auth.UserRegisterDTO;
import com.lycoris.entity.Role;
import com.lycoris.entity.User;
import com.lycoris.entity.UserRole;
import com.lycoris.mapper.RoleMapper;
import com.lycoris.mapper.UserMapper;
import com.lycoris.mapper.UserRoleMapper;
import com.lycoris.service.RoleService;
import com.lycoris.service.UserService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 用户 Service 实现
 * @Entity com.lycoris.entity.User
 */
@Service
@Slf4j
public class UserServiceImpl extends ServiceImpl<UserMapper, User> implements UserService {

    /** 注册时给新用户分配的默认角色编码 */
    private static final String DEFAULT_ROLE_CODE = "normal";

    /** 后台新增用户的默认密码 */
    private static final String DEFAULT_PASSWORD = "123456";

    @Autowired
    private UserMapper userMapper;
    @Autowired
    private UserRoleMapper userRoleMapper;
    @Autowired
    private RoleMapper roleMapper;
    @Autowired
    private UserConverter userConverter;
    @Autowired
    private RoleService roleService;
    @Autowired
    private TokenService tokenService;

    // ================= 注册 / 登录 =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Boolean register(UserRegisterDTO dto) {
        // 1. 参数校验
        if (!dto.getPassword().equals(dto.getConfirmPassword())) {
            throw new BusinessException("两次输入的密码不一致");
        }
        // 2. 用户名查重
        if (isUsernameExists(dto.getUsername())) {
            throw new BusinessException("用户名已存在");
        }
        // 3. 邮箱查重 (统一去除首尾空白并转小写, 与登录查询口径一致)
        String email = dto.getEmail().trim().toLowerCase(Locale.ROOT);
        if (isEmailExists(email)) {
            throw new BusinessException("邮箱已被注册");
        }
        // 4. DTO → Entity
        User user = userConverter.toEntity(dto);
        user.setEmail(email);
        // 5. 密码加密
        user.setPassword(Md5Utils.encode(dto.getPassword()));
        // 6. 落库
        if (userMapper.insert(user) <= 0) {
            throw new BusinessException(500, "注册失败");
        }
        // 7. 分配默认角色
        Long roleId = roleService.getRoleIdByCode(DEFAULT_ROLE_CODE);
        if (roleId == null) {
            throw new BusinessException(500, "默认角色不存在, 请先初始化 sys_role 表");
        }
        UserRole userRole = new UserRole();
        userRole.setUserId(user.getId());
        userRole.setRoleId(roleId);
        if (userRoleMapper.insert(userRole) <= 0) {
            // 抛异常触发回滚, 保证"用户 + 默认角色"原子成立, 不产生无角色的幽灵用户
            throw new BusinessException(500, "注册失败");
        }
        return true;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean createUserWithDefaultRole(UserAddDTO dto) {
        // 1. 先查重给准确文案 (并发漏网时由 DuplicateKeyException 兜底)
        if (isUsernameExists(dto.getUsername())) {
            throw new BusinessException("用户名已存在");
        }
        if (isEmailExists(dto.getEmail())) {
            throw new BusinessException("邮箱已被注册");
        }
        // 2. 落库, 统一默认密码
        User user = new User();
        user.setUsername(dto.getUsername());
        user.setEmail(dto.getEmail().trim().toLowerCase(Locale.ROOT));
        user.setPassword(Md5Utils.encode(DEFAULT_PASSWORD));
        user.setStatus(1);
        if (userMapper.insert(user) <= 0) {
            throw new BusinessException(500, "添加失败");
        }
        // 3. 分配角色: 指定角色优先, 未指定则与自助注册口径一致默认 normal, 避免出现无角色的幽灵用户
        List<Long> roleIds = dto.getRoleIds();
        if (roleIds == null || roleIds.isEmpty()) {
            Long normalRoleId = roleService.getRoleIdByCode(DEFAULT_ROLE_CODE);
            if (normalRoleId == null) {
                throw new BusinessException(500, "默认角色不存在, 请先初始化 sys_role 表");
            }
            roleIds = List.of(normalRoleId);
        }
        for (Long roleId : roleIds) {
            UserRole userRole = new UserRole();
            userRole.setUserId(user.getId());
            userRole.setRoleId(roleId);
            if (userRoleMapper.insert(userRole) <= 0) {
                throw new BusinessException(500, "添加失败");
            }
        }
        return true;
    }

    @Override
    public User login(UserLoginDTO dto) {
        // 账号自动识别: 含 @ 按邮箱查(统一小写, 与注册落库口径一致), 否则按用户名查
        String account = dto.getAccount().trim();
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        if (account.contains("@")) {
            wrapper.eq(User::getEmail, account.toLowerCase(Locale.ROOT));
        } else {
            wrapper.eq(User::getUsername, account);
        }
        wrapper.eq(User::getStatus, 1);
        User user = userMapper.selectOne(wrapper);
        // 账号不存在与密码错误合并为同一文案, 防止账号枚举
        if (user == null || !Md5Utils.matches(dto.getPassword(), user.getPassword())) {
            throw new BusinessException("用户名/邮箱或密码错误");
        }
        return user;
    }

    // ================= 用户-角色关联 =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean assignRoles(Long userId, List<Long> roleIds) {
        // 1. 清空旧关联
        userRoleMapper.deleteByUserId(userId);
        // 2. 插入新关联
        if (roleIds != null && !roleIds.isEmpty()) {
            for (Long roleId : roleIds) {
                UserRole ur = new UserRole();
                ur.setUserId(userId);
                ur.setRoleId(roleId);
                userRoleMapper.insert(ur);
            }
        }
        return true;
    }

    @Override
    public List<Long> getUserRoleIds(Long userId) {
        return userRoleMapper.selectRoleIdsByUserId(userId);
    }

    @Override
    public void fillRoleNames(List<User> users) {
        if (users == null || users.isEmpty()) return;
        List<Long> userIds = users.stream().map(User::getId).toList();
        // 一次查出这批用户的全部关联
        List<UserRole> links = userRoleMapper.selectList(
                new LambdaQueryWrapper<UserRole>().in(UserRole::getUserId, userIds));
        if (links.isEmpty()) {
            users.forEach(u -> u.setRoleNames(List.of()));
            return;
        }
        // 一次查出涉及的全部角色, 内存组装 userId -> [roleName]
        List<Long> roleIds = links.stream().map(UserRole::getRoleId).distinct().toList();
        Map<Long, String> roleNameMap = roleMapper.selectBatchIds(roleIds).stream()
                .collect(Collectors.toMap(Role::getId, Role::getRoleName));
        Map<Long, List<String>> userRoleNames = links.stream()
                .filter(l -> roleNameMap.containsKey(l.getRoleId()))
                .collect(Collectors.groupingBy(
                        UserRole::getUserId,
                        Collectors.mapping(l -> roleNameMap.get(l.getRoleId()), Collectors.toList())));
        users.forEach(u -> u.setRoleNames(userRoleNames.getOrDefault(u.getId(), List.of())));
    }

    // ================= 存在性检查 =================

    @Override
    public Boolean isUsernameExists(String username) {
        return userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getUsername, username)
        ) > 0;
    }

    @Override
    public Boolean isEmailExists(String email) {
        // 内部统一小写, 调用方传原始大小写也能正确查重
        return userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getEmail, email.trim().toLowerCase(Locale.ROOT))
        ) > 0;
    }

    // ================= 密码管理 =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean resetPassword(Long id, String oldPassword, String newPassword) {
        User user = userMapper.selectById(id);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        if (!Md5Utils.matches(oldPassword, user.getPassword())) {
            throw new BusinessException("原密码错误");
        }
        user.setPassword(Md5Utils.encode(newPassword));
        // updatedAt 由 MyMetaObjectHandler 自动填充
        boolean success = userMapper.updateById(user) > 0;
        if (success) {
            log.info("用户 {} 修改密码成功", id);
        }
        return success;
    }

    @Override
    public User getUserByEmail(String email) {
        return userMapper.selectOne(
                new LambdaQueryWrapper<User>()
                        .eq(User::getEmail, email.trim().toLowerCase(Locale.ROOT))
        );
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean resetPasswordByEmail(String email, String newPassword) {
        User user = getUserByEmail(email);
        if (user == null) {
            return false;
        }
        user.setPassword(Md5Utils.encode(newPassword));
        boolean success = userMapper.updateById(user) > 0;
        if (success) {
            log.info("通过邮箱重置密码成功: email={}", email);
        }
        return success;
    }

    // ================= 账号状态 =================

    @Override
    public boolean changeStatus(Long id, Integer status) {
        User user = new User();
        user.setId(id);
        user.setStatus(status);
        boolean success = userMapper.updateById(user) > 0;
        // 禁用即下线: 失效已签发会话, 避免禁用后旧 token 仍可访问认证接口
        if (success && status != null && status == 0) {
            tokenService.forceLogout(id);
        }
        return success;
    }

    @Override
    public boolean disable(Long id) {
        return changeStatus(id, 0);
    }

    // ================= 级联删除 (放弃外键, 走应用层事务) =================

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean removeCascade(Long userId) {
        if (userId == null) return false;
        // 先清关联表, 再删主表, 避免中间态出现孤儿数据
        userRoleMapper.deleteByUserId(userId);
        return userMapper.deleteById(userId) > 0;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public boolean removeBatchCascade(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return false;
        userRoleMapper.deleteByUserIds(userIds);
        return userMapper.deleteByIds(userIds) > 0;
    }
}
