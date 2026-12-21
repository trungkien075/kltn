package service;

import entity.VaiTro;

/** Người dùng đang đăng nhập (lấy từ JWT + tài khoản trong DB). */
public record AuthUser(Integer accountId, Integer employeeId, String username, String name, VaiTro role) {}
