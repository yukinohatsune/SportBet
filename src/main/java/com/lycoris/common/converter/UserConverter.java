package com.lycoris.common.converter;


import com.lycoris.entity.User;
import com.lycoris.dto.request.auth.UserRegisterDTO;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Component;

@Component
public class UserConverter {
    public User toEntity(UserRegisterDTO dto) {
        User user = new User();
        // 同名属性自动复制
        BeanUtils.copyProperties(dto, user);
        return user;
    }




}
