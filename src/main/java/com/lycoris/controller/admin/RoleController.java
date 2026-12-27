package com.lycoris.controller.admin;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.lycoris.common.result.Result;
import com.lycoris.dto.request.RoleAddDTO;
import com.lycoris.entity.Role;
import com.lycoris.service.RoleService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * 后台管理端 - 角色管理
 * SecurityConfig 已按 /api/admin/** → hasAnyRole('SUPER', 'ADMIN') 拦截
 * 已放弃: assignPermissions (权限模型已删除), role.level (不再有层级)
 */
@Slf4j
@RestController
@RequestMapping("/api/admin/roles")
public class RoleController {

    @Autowired
    private RoleService roleService;

    // 分页查询角色
    @GetMapping
    public Result<Page<Role>> page(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword) {

        Page<Role> pageParam = new Page<>(page, size);
        LambdaQueryWrapper<Role> wrapper = new LambdaQueryWrapper<>();
        if (keyword != null && !keyword.isEmpty()) {
            wrapper.like(Role::getRoleName, keyword)
                   .or().like(Role::getRoleCode, keyword);
        }
        wrapper.orderByDesc(Role::getCreatedAt);
        return Result.success(roleService.page(pageParam, wrapper));
    }

    // 添加角色 (仅超管)
    @PostMapping
    @PreAuthorize("hasRole('SUPER')")
    public Result<Void> add(@RequestBody @Valid RoleAddDTO dto) {
        // roleCode 唯一, 先查重给准确文案 (并发漏网时由 DuplicateKeyException 兜底)
        if (roleService.count(new LambdaQueryWrapper<Role>()
                .eq(Role::getRoleCode, dto.getRoleCode())) > 0) {
            return Result.error("角色编码已存在");
        }
        Role role = new Role();
        BeanUtils.copyProperties(dto, role);
        return roleService.save(role) ? Result.success() : Result.error("添加角色失败");
    }

    // 编辑角色 (仅超管)
    @PutMapping
    @PreAuthorize("hasRole('SUPER')")
    public Result<Void> edit(@RequestBody Role role) {
        if (role.getId() == null) {
            return Result.error("角色ID不能为空");
        }
        if (roleService.getById(role.getId()) == null) {
            return Result.error("角色不存在");
        }
        return roleService.updateById(role) ? Result.success() : Result.error("编辑失败");
    }

    // 删除角色 (级联清 sys_user_role, 仅超管)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER')")
    public Result<Void> delete(@PathVariable Long id) {
        return roleService.removeCascade(id) ? Result.success() : Result.error("删除角色失败");
    }
}
