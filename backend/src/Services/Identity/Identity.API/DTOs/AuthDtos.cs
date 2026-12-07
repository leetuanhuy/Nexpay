namespace Identity.API.DTOs;

public record RegisterRequest(
    string Email,
    string Password,
    string FullName,
    string? PhoneNumber = null,
    string? Role = "Customer"
);

public record LoginRequest(
    string Email,
    string Password
);

public record RefreshTokenRequest(
    string RefreshToken
);

public record UserDto(
    Guid Id,
    string Email,
    string FullName,
    string Role,
    string Status
);

public record AdminUserDto(
    Guid Id,
    string Email,
    string FullName,
    string Role,
    string Status,
    DateTime CreatedAtUtc
);

public record UpdateUserRoleStatusRequest(
    string? Role = null,
    string? Status = null
);

public record AuthResponse(
    string AccessToken,
    string RefreshToken,
    int ExpiresInSeconds,
    UserDto User
);

