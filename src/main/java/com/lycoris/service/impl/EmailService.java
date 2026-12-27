package com.lycoris.service.impl;

import com.lycoris.common.exception.BusinessException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {
    @Autowired
    private JavaMailSender mailSender;

    @Value("${spring.mail.username}") // 发件人邮箱
    private String fromEmail;

    public void sendEmail(String toEmail, String subject, String content) {
        // 创建邮件对象
        SimpleMailMessage message = new SimpleMailMessage();
        // 设置邮件内容
        message.setFrom(fromEmail);  // 发件人邮箱
        message.setTo(toEmail);  // 收件人邮箱
        message.setSubject(subject); // 邮件主题
        message.setText(content);  // 邮件内容
        // 发送邮件
        try {
            mailSender.send(message);
        } catch (MailException e){
            throw new BusinessException(500, "邮件发送失败");
        }
    }
}
