package com.lycoris.controller.admin;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lycoris.common.result.Result;
import com.lycoris.dto.request.UserAddDTO;
import com.lycoris.entity.User;
import com.lycoris.service.UserService;
import com.lycoris.service.impl.TokenService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Locale;

/**
 * 后台管理端 - 用户管理
 * SecurityConfig 已按 /api/admin/** → hasAnyRole('SUPER', 'ADMIN') 拦截
 * 超管专属操作 (如删除管理员) 用 @PreAuthorize 单独控制
 */
@Slf4j
@RestController
@RequestMapping("/api/admin/user")
public class AdminUserController {

    @Autowired
    private UserService userService;
    @Autowired
    private TokenService tokenService;

    // 用户分页列表
    @GetMapping
    public Result<Page<User>> page(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword) {

        Page<User> pageObject = new Page<>(page, size);
        LambdaQueryWrapper<User> wrapper = new LambdaQueryWrapper<>();
        wrapper.orderByDesc(User::getCreatedAt);

        if (keyword != null && !keyword.isEmpty()) {
            wrapper.and(w -> w.like(User::getUsername, keyword)
                    .or().like(User::getEmail, keyword));
        }

        Page<User> userPage = userService.page(pageObject, wrapper);
        // 抹掉密码不外泄
        userPage.getRecords().forEach(u -> u.setPassword(null));
        // 填充角色名称 (列表页角色列展示)
        userService.fillRoleNames(userPage.getRecords());
        return Result.success(userPage);
    }

    // 添加用户 (默认密码 123456, 默认分配 normal 角色)
    @PostMapping
    public Result<Void> add(@RequestBody @Valid UserAddDTO dto) {
        userService.createUserWithDefaultRole(dto);
        return Result.success();
    }

    // 编辑用户 (不修改密码, 密码走专门流程)
    @PutMapping("/{id}")
    public Result<Void> edit(@PathVariable Long id, @RequestBody User user) {
        user.setId(id);
        user.setPassword(null);
        if (user.getEmail() != null) {
            user.setEmail(user.getEmail().trim().toLowerCase(Locale.ROOT));
        }
        return userService.updateById(user) ? Result.success() : Result.error("编辑失败");
    }

    // 删除用户 (物理删除, 级联清理 sys_user_role, 并失效已签发会话)
    @DeleteMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public Result<Void> delete(@PathVariable Long id) {
        if (!userService.removeCascade(id)) {
            return Result.error("删除失败");
        }
        // 删除成功后立即失效该用户会话, 防止残留 token 在 TTL 内继续访问认证接口
        tokenService.forceLogout(id);
        return Result.success();
    }

    // 批量删除用户 (级联清理, 并逐个失效会话)
    @DeleteMapping("/batch")
    public Result<Void> deleteBatch(@RequestBody List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return Result.error("请选择要删除的用户");
        }
        if (!userService.removeBatchCascade(ids)) {
            return Result.error("批量删除失败");
        }
        ids.forEach(tokenService::forceLogout);
        return Result.success();
    }

    // 启用/禁用用户 (禁用时踢掉该用户已签发会话)
    @PutMapping("/{id}/status")
    public Result<Void> changeStatus(@PathVariable Long id, @RequestParam Integer status) {
        return userService.changeStatus(id, status) ? Result.success() : Result.error("操作失败");
    }

    // 给用户分配角色
    @PutMapping("/{id}/roles")
    public Result<Void> assignRoles(@PathVariable Long id, @RequestBody List<Long> roleIds) {
        return userService.assignRoles(id, roleIds) ? Result.success() : Result.error("分配失败");
    }

    // 查询用户当前角色 ID 列表 (前端分配角色时的默认勾选)
    // 返回字符串数组: 雪花 ID 超出 JS 安全整数范围, 直接输出数字会在前端丢失精度
    @GetMapping("/{id}/roles")
    public Result<List<String>> getUserRoleIds(@PathVariable Long id) {
        return Result.success(userService.getUserRoleIds(id).stream().map(String::valueOf).toList());
    }
}
