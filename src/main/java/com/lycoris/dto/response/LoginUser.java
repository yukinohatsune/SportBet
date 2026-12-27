package com.lycoris.dto.response;

import com.lycoris.entity.User;
import lombok.Data;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Spring Security 上下文中的登录用户
 * 只保留角色 (roles), 权限模型已放弃, 不再持有 permissions
 */
@Data
public class LoginUser implements UserDetails {

    private Long id;
    private Long loginTime;
    private Long expireTime;
    private User user;

    /**
     * 角色编码列表: super / admin / normal
     * Spring Security 会自动加 ROLE_ 前缀, 因此业务代码用 hasRole("ADMIN") 匹配 admin
     */
    private List<String> roles;

    public LoginUser() {
    }

    public LoginUser(Long id, User user, List<String> roles) {
        this.id = id;
        this.user = user;
        this.roles = roles;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        Set<GrantedAuthority> authorities = new HashSet<>();
        if (roles != null) {
            // Spring Security 的 hasRole("ADMIN") 内部会转成 ROLE_ADMIN 比较，
            // 而 DB 中 role_code 惯例存小写 admin，故在此统一转大写，避免大小写不匹配
            roles.forEach(role -> authorities.add(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase())));
        }
        return authorities;
    }

    /** 便捷方法: 是否拥有某个角色 (不含 ROLE_ 前缀) */
    public boolean hasRole(String role) {
        return roles != null && roles.contains(role);
    }

    @Override
    public String getPassword() {
        return user.getPassword();
    }

    @Override
    public String getUsername() {
        return user.getUsername();
    }

    @Override
    public boolean isEnabled() {
        return user.getStatus() != null && user.getStatus() == 1;
    }
}
