package com.lycoris;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;

@SpringBootApplication(exclude = {DataSourceAutoConfiguration.class})
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
        System.out.println("Lycoris 后端启动成功~\n" +
                " __   _  _  ___  _____  ____  ____  ___ \n" +
                "(  ) ( \\/ )/ __)(  _  )(  _ \\(_  _)/ __)\n" +
                " )(__ \\  /( (__  )(_)(  )   / _)(_ \\__ \\\n" +
                "(____)(__) \\___)(_____)(_)\\_)(____)(___/" );
    }
}
