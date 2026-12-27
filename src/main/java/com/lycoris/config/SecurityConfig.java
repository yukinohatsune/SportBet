package com.lycoris.config;


import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;

/**
 * spring security 安全配置类
 * 这个类就像是整个系统的"保安队长", 负责配置系统的安全规则
 * 1.哪些门可以自由出入(公开接口)
 * 2.哪些门需要检查证件(需要登录)
 * 3.如何检查证件(JWT认证)
 * 4.发现可疑人员如何处理(异常处理)
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity(securedEnabled = true) //启用方法级别的安全控制(就像给每个房间再加了一把锁)
public class SecurityConfig {
    @Resource
    private JwtAuthenticationEntryPoint authenticationEntryPoint;
    @Resource
    private JwtAuthenticationTokenFilter authenticationTokenFilter;
    @Resource
    private JwtAccessDeniedHandler jwtAccessDeniedHandler;

    /**
     * CORS 跨域配置源
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        // 允许的源（生产环境需要指定具体域名，不要用 *）
        // 开发环境允许所有
        configuration.setAllowedOriginPatterns(Arrays.asList("*"));
        // 或者指定具体源
        // configuration.setAllowedOrigins(Arrays.asList("http://localhost:5173", "http://127.0.0.1:5173"));

        // 允许的请求方法
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));

        // 允许的请求头
        configuration.setAllowedHeaders(Arrays.asList("*"));

        // 暴露的响应头（允许前端读取）
        configuration.setExposedHeaders(Arrays.asList("Authorization", "X-Total-Count"));

        // 是否允许携带凭证（cookie/token）
        configuration.setAllowCredentials(true);

        // 预检请求缓存时间（秒），减少 OPTIONS 请求
        configuration.setMaxAge(3600L);

        // 对所有路径应用 CORS 配置
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }


    /**
     * 安全过滤器链 - 整个安保系统的核心配置
     * 1.跨域检查 -> 2.防止CSRF防护 -> 3.处理异常 -> 4.路径的权限检查 -> 5.JWT验证
     * @param http spring security提供的配置工具
     * @return 配置好的安全过滤器链
     * @throws Exception 异常
     */
    @Bean
    protected SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                //1.开启跨域支持(允许前端应用访问)
//                .cors(Customizer.withDefaults())
                // 1. 使用自定义 CORS 配置源（替换 .cors(Customizer.withDefaults())）
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))

                //2.禁用CSRF防护(因为我们是前后端分离, 用JWT进行认证就行了)
                //解释: 这个防护是防止网站被恶意利用的安全机制
                //但是前后端分离 + JWT认证的情况下, 可以关闭, 因为每次请求都携带token
                .csrf(AbstractHttpConfigurer::disable)

                //3.响应头配置 - 防止点击劫持攻击的工具
                // 就像告诉浏览器: "你不要让别人把我家的网页嵌入到他们的网页里"
                .headers(headers -> headers.frameOptions(HeadersConfigurer.FrameOptionsConfig::sameOrigin))

                //4.禁用Session - 使用无状态认证(JWT)
                // 每次请求都独立验证, 不需要记住用户的登录状态
                //好处: 容易拓展, 多个服务器之间不需要同步session
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                //5.异常处理 - 当认证失败时的处理方式
                //比如: 没有带token, token过期, token无效等情况
                //就像是安检员发现有人想蒙混过关时的处理流程
                .exceptionHandling(e -> e
                        // 未登录处理（401）
                        .authenticationEntryPoint(authenticationEntryPoint)
                        // 权限不足处理（403）
                        .accessDeniedHandler(jwtAccessDeniedHandler))

                //6.路径权限配置 - 定义哪些路径需要认证, 哪些路径不需要认证
                .authorizeHttpRequests(auth  -> auth
                        //公开接口 - 所有人都可以访问
                        .requestMatchers("/api/auth/**","/api/public/**").permitAll()
                        //后台管理接口 - 仅超管或管理员
                        .requestMatchers("/api/admin/**").hasAnyRole("SUPER", "ADMIN")
                        //其他所有请求都需要认证
                        .anyRequest().authenticated()
                )

                //7.退出登录处理
                .logout(logout -> logout.logoutUrl("/logout")
                        //退出成功之后 - 返回 200 状态码
                        .logoutSuccessHandler((req, res, auth) -> res.setStatus(HttpServletResponse.SC_OK))
                )

                //8.添加JWT的过滤器 - 在用户密码过滤器之前执行
                .addFilterBefore(authenticationTokenFilter, UsernamePasswordAuthenticationFilter.class);


        return http.build();
    }

}