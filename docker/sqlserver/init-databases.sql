-- =========================================================================
-- Nexpay Microservices Database Initialization Script
-- Databases:
--   1. Nexpay_IdentityDb (User Authentication & Token Management)
--   2. Nexpay_WalletDb   (User Balance & Financial Ledger)
--   3. Nexpay_PaymentDb  (Payment Order & Transaction Processing)
-- =========================================================================

-- 1. TẠO CÁC DATABASE ĐỘC LẬP
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'Nexpay_IdentityDb')
    CREATE DATABASE Nexpay_IdentityDb;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'Nexpay_WalletDb')
    CREATE DATABASE Nexpay_WalletDb;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'Nexpay_PaymentDb')
    CREATE DATABASE Nexpay_PaymentDb;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'Nexpay_OrderDb')
    CREATE DATABASE Nexpay_OrderDb;
GO

-- =========================================================================
-- 2. SCHEMA: Nexpay_IdentityDb
-- =========================================================================
USE Nexpay_IdentityDb;
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Users' AND xtype='U')
BEGIN
    CREATE TABLE Users (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        Email NVARCHAR(256) NOT NULL UNIQUE,
        PasswordHash NVARCHAR(500) NOT NULL,
        FullName NVARCHAR(150) NOT NULL,
        PhoneNumber NVARCHAR(20) NULL,
        Role NVARCHAR(50) NOT NULL DEFAULT 'User',
        Status NVARCHAR(50) NOT NULL DEFAULT 'Active', -- Active, Suspended, Inactive
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAtUtc DATETIME2 NULL
    );
END
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='RefreshTokens' AND xtype='U')
BEGIN
    CREATE TABLE RefreshTokens (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        UserId UNIQUEIDENTIFIER NOT NULL,
        Token NVARCHAR(500) NOT NULL,
        ExpiresAtUtc DATETIME2 NOT NULL,
        IsRevoked BIT NOT NULL DEFAULT 0,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ReplacedByToken NVARCHAR(500) NULL,
        CONSTRAINT FK_RefreshTokens_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_RefreshTokens_UserId ON RefreshTokens(UserId);
END
GO

-- =========================================================================
-- 3. SCHEMA: Nexpay_WalletDb
-- =========================================================================
USE Nexpay_WalletDb;
GO

-- Bảng Ví: Sử dụng RowVersion (timestamp) để chống Race Condition khi trừ tiền đồng thời
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Wallets' AND xtype='U')
BEGIN
    CREATE TABLE Wallets (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        UserId UNIQUEIDENTIFIER NOT NULL UNIQUE,
        Balance DECIMAL(18, 4) NOT NULL DEFAULT 0.0000,
        Currency NVARCHAR(3) NOT NULL DEFAULT 'VND',
        Status NVARCHAR(50) NOT NULL DEFAULT 'Active', -- Active, Locked, Frozen
        RowVersion ROWVERSION NOT NULL, -- Dùng cho Optimistic Concurrency Control
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAtUtc DATETIME2 NULL,
        CONSTRAINT CK_Wallets_Balance CHECK (Balance >= 0) -- Không bao giờ để âm số dư ở cấp DB
    );
    CREATE INDEX IX_Wallets_UserId ON Wallets(UserId);
END
GO

-- Bảng Sổ cái (Ledger): Ghi nhận toàn bộ biến động tiền tệ (Audit Trail)
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='WalletTransactions' AND xtype='U')
BEGIN
    CREATE TABLE WalletTransactions (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        WalletId UNIQUEIDENTIFIER NOT NULL,
        Amount DECIMAL(18, 4) NOT NULL,
        Type NVARCHAR(20) NOT NULL, -- Credit (+), Debit (-)
        BalanceBefore DECIMAL(18, 4) NOT NULL,
        BalanceAfter DECIMAL(18, 4) NOT NULL,
        ReferenceId NVARCHAR(100) NULL, -- ID của PaymentOrder hoặc DepositOrder bên ngoài
        ReferenceType NVARCHAR(50) NULL, -- 'PaymentOrder', 'Topup', 'Transfer'
        Description NVARCHAR(500) NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_WalletTransactions_Wallets FOREIGN KEY (WalletId) REFERENCES Wallets(Id)
    );
    CREATE INDEX IX_WalletTransactions_WalletId ON WalletTransactions(WalletId);
    CREATE INDEX IX_WalletTransactions_ReferenceId ON WalletTransactions(ReferenceId);
END
GO

-- Bảng Transactional Outbox: Đảm bảo Atomicity giữa ghi DB và publish Event lên RabbitMQ
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OutboxMessages' AND xtype='U')
BEGIN
    CREATE TABLE OutboxMessages (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        Type NVARCHAR(255) NOT NULL, -- Tên class Event (vd: WalletDebitedEvent)
        Content NVARCHAR(MAX) NOT NULL, -- JSON payload của Event
        OccurredOnUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ProcessedOnUtc DATETIME2 NULL,
        Error NVARCHAR(MAX) NULL
    );
    CREATE INDEX IX_OutboxMessages_ProcessedOnUtc ON OutboxMessages(ProcessedOnUtc);
END
GO

-- Bảng Idempotent Requests: Tránh duplicate processing khi Client retry request
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='IdempotencyRequests' AND xtype='U')
BEGIN
    CREATE TABLE IdempotencyRequests (
        [Key] NVARCHAR(100) PRIMARY KEY, -- Idempotency-Key từ HTTP Header
        ResponseContent NVARCHAR(MAX) NULL,
        StatusCode INT NOT NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- Bảng Yêu cầu rút tiền (Withdrawal / Payout Requests)
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='WithdrawalRequests' AND xtype='U')
BEGIN
    CREATE TABLE WithdrawalRequests (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        UserId UNIQUEIDENTIFIER NOT NULL,
        WalletId UNIQUEIDENTIFIER NOT NULL,
        Amount DECIMAL(18, 4) NOT NULL,
        BankName NVARCHAR(100) NOT NULL,
        AccountNumber NVARCHAR(50) NOT NULL,
        AccountHolder NVARCHAR(150) NOT NULL,
        Status NVARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, Approved, Rejected
        AdminNote NVARCHAR(500) NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ProcessedAtUtc DATETIME2 NULL,
        CONSTRAINT FK_WithdrawalRequests_Wallets FOREIGN KEY (WalletId) REFERENCES Wallets(Id)
    );
    CREATE INDEX IX_WithdrawalRequests_UserId ON WithdrawalRequests(UserId);
    CREATE INDEX IX_WithdrawalRequests_Status ON WithdrawalRequests(Status);
END
GO

-- =========================================================================
-- STORED PROCEDURES (Banking Grade - Pessimistic Locking & Atomic Ledger)
-- =========================================================================

-- 1. CREDIT WALLET
CREATE OR ALTER PROCEDURE sp_CreditWallet
    @UserId UNIQUEIDENTIFIER,
    @Amount DECIMAL(18, 4),
    @ReferenceId NVARCHAR(100) = NULL,
    @ReferenceType NVARCHAR(50) = 'Topup',
    @Description NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
        DECLARE @WalletId UNIQUEIDENTIFIER;
        DECLARE @CurrentBalance DECIMAL(18, 4);
        DECLARE @Status NVARCHAR(50);

        -- PESSIMISTIC LOCK: Lock the wallet row exclusively (UPDLOCK, ROWLOCK)
        SELECT @WalletId = Id, @CurrentBalance = Balance, @Status = Status
        FROM Wallets WITH (UPDLOCK, ROWLOCK)
        WHERE UserId = @UserId;

        IF (@WalletId IS NULL)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50001, 'Wallet not found for the specified user.', 1;
        END

        IF (@Status <> 'Active')
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50003, 'Wallet is not active.', 1;
        END

        IF (@Amount <= 0)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50004, 'Credit amount must be greater than zero.', 1;
        END

        -- Add balance
        DECLARE @NewBalance DECIMAL(18, 4) = @CurrentBalance + @Amount;
        UPDATE Wallets
        SET Balance = @NewBalance,
            UpdatedAtUtc = SYSUTCDATETIME()
        WHERE Id = @WalletId;

        -- Record ledger transaction
        DECLARE @TransactionId UNIQUEIDENTIFIER = NEWID();
        DECLARE @Now DATETIME2 = SYSUTCDATETIME();

        INSERT INTO WalletTransactions (
            Id, WalletId, Amount, Type,
            BalanceBefore, BalanceAfter,
            ReferenceId, ReferenceType, Description, CreatedAtUtc
        )
        VALUES (
            @TransactionId, @WalletId, @Amount, 'Credit',
            @CurrentBalance, @NewBalance,
            @ReferenceId, @ReferenceType, @Description, @Now
        );

    COMMIT TRANSACTION;

    -- Return transaction record
    SELECT
        Id = @TransactionId,
        WalletId = @WalletId,
        Amount = @Amount,
        Type = 'Credit',
        BalanceBefore = @CurrentBalance,
        BalanceAfter = @NewBalance,
        ReferenceId = @ReferenceId,
        ReferenceType = @ReferenceType,
        Description = @Description,
        CreatedAtUtc = @Now;
END;
GO

-- 2. DEBIT WALLET
CREATE OR ALTER PROCEDURE sp_DebitWallet
    @UserId UNIQUEIDENTIFIER,
    @Amount DECIMAL(18, 4),
    @ReferenceId NVARCHAR(100) = NULL,
    @ReferenceType NVARCHAR(50) = 'Payment',
    @Description NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRANSACTION;
        DECLARE @WalletId UNIQUEIDENTIFIER;
        DECLARE @CurrentBalance DECIMAL(18, 4);
        DECLARE @Status NVARCHAR(50);

        -- PESSIMISTIC LOCK: Lock the wallet row exclusively
        SELECT @WalletId = Id, @CurrentBalance = Balance, @Status = Status
        FROM Wallets WITH (UPDLOCK, ROWLOCK)
        WHERE UserId = @UserId;

        IF (@WalletId IS NULL)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50001, 'Wallet not found for the specified user.', 1;
        END

        IF (@Status <> 'Active')
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50003, 'Wallet is not active.', 1;
        END

        IF (@Amount <= 0)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50004, 'Debit amount must be greater than zero.', 1;
        END

        IF (@CurrentBalance < @Amount)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50002, 'Insufficient wallet balance for this transaction.', 1;
        END

        -- Deduct balance
        DECLARE @NewBalance DECIMAL(18, 4) = @CurrentBalance - @Amount;
        UPDATE Wallets
        SET Balance = @NewBalance,
            UpdatedAtUtc = SYSUTCDATETIME()
        WHERE Id = @WalletId;

        -- Record ledger transaction
        DECLARE @TransactionId UNIQUEIDENTIFIER = NEWID();
        DECLARE @Now DATETIME2 = SYSUTCDATETIME();

        INSERT INTO WalletTransactions (
            Id, WalletId, Amount, Type,
            BalanceBefore, BalanceAfter,
            ReferenceId, ReferenceType, Description, CreatedAtUtc
        )
        VALUES (
            @TransactionId, @WalletId, @Amount, 'Debit',
            @CurrentBalance, @NewBalance,
            @ReferenceId, @ReferenceType, @Description, @Now
        );

    COMMIT TRANSACTION;

    -- Return transaction record
    SELECT
        Id = @TransactionId,
        WalletId = @WalletId,
        Amount = @Amount,
        Type = 'Debit',
        BalanceBefore = @CurrentBalance,
        BalanceAfter = @NewBalance,
        ReferenceId = @ReferenceId,
        ReferenceType = @ReferenceType,
        Description = @Description,
        CreatedAtUtc = @Now;
END;
GO

-- 3. TRANSFER WALLET (Atomic Double-Entry P2P Transfer with Deadlock Prevention)
CREATE OR ALTER PROCEDURE sp_TransferWallet
    @SenderUserId UNIQUEIDENTIFIER,
    @ReceiverUserId UNIQUEIDENTIFIER,
    @Amount DECIMAL(18, 4),
    @Description NVARCHAR(500) = NULL,
    @ReferenceId NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF (@SenderUserId = @ReceiverUserId)
    BEGIN
        THROW 50005, 'Sender and receiver cannot be the same account.', 1;
    END

    IF (@Amount <= 0)
    BEGIN
        THROW 50004, 'Transfer amount must be greater than zero.', 1;
    END

    BEGIN TRANSACTION;
        DECLARE @SenderWalletId UNIQUEIDENTIFIER;
        DECLARE @SenderBalance DECIMAL(18, 4);
        DECLARE @SenderStatus NVARCHAR(50);

        DECLARE @ReceiverWalletId UNIQUEIDENTIFIER;
        DECLARE @ReceiverBalance DECIMAL(18, 4);
        DECLARE @ReceiverStatus NVARCHAR(50);

        -- DEADLOCK PREVENTION: Always lock rows in deterministic monotonic order of UserId
        IF (@SenderUserId < @ReceiverUserId)
        BEGIN
            SELECT @SenderWalletId = Id, @SenderBalance = Balance, @SenderStatus = Status
            FROM Wallets WITH (UPDLOCK, ROWLOCK)
            WHERE UserId = @SenderUserId;

            SELECT @ReceiverWalletId = Id, @ReceiverBalance = Balance, @ReceiverStatus = Status
            FROM Wallets WITH (UPDLOCK, ROWLOCK)
            WHERE UserId = @ReceiverUserId;
        END
        ELSE
        BEGIN
            SELECT @ReceiverWalletId = Id, @ReceiverBalance = Balance, @ReceiverStatus = Status
            FROM Wallets WITH (UPDLOCK, ROWLOCK)
            WHERE UserId = @ReceiverUserId;

            SELECT @SenderWalletId = Id, @SenderBalance = Balance, @SenderStatus = Status
            FROM Wallets WITH (UPDLOCK, ROWLOCK)
            WHERE UserId = @SenderUserId;
        END

        -- Validate Wallets
        IF (@SenderWalletId IS NULL)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50001, 'Sender wallet not found.', 1;
        END

        IF (@ReceiverWalletId IS NULL)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50006, 'Receiver wallet not found.', 1;
        END

        IF (@SenderStatus <> 'Active')
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50003, 'Sender wallet is not active.', 1;
        END

        IF (@ReceiverStatus <> 'Active')
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50007, 'Receiver wallet is not active.', 1;
        END

        IF (@SenderBalance < @Amount)
        BEGIN
            ROLLBACK TRANSACTION;
            THROW 50002, 'Insufficient wallet balance for this transfer.', 1;
        END

        -- Execute Balance Updates
        DECLARE @SenderNewBalance DECIMAL(18, 4) = @SenderBalance - @Amount;
        DECLARE @ReceiverNewBalance DECIMAL(18, 4) = @ReceiverBalance + @Amount;
        DECLARE @Now DATETIME2 = SYSUTCDATETIME();

        UPDATE Wallets
        SET Balance = @SenderNewBalance, UpdatedAtUtc = @Now
        WHERE Id = @SenderWalletId;

        UPDATE Wallets
        SET Balance = @ReceiverNewBalance, UpdatedAtUtc = @Now
        WHERE Id = @ReceiverWalletId;

        -- Record Double-Entry Audit Ledger Transactions
        DECLARE @SenderTxId UNIQUEIDENTIFIER = NEWID();
        DECLARE @ReceiverTxId UNIQUEIDENTIFIER = NEWID();

        -- 1. Debit from Sender
        INSERT INTO WalletTransactions (
            Id, WalletId, Amount, Type,
            BalanceBefore, BalanceAfter,
            ReferenceId, ReferenceType, Description, CreatedAtUtc
        )
        VALUES (
            @SenderTxId, @SenderWalletId, @Amount, 'Debit',
            @SenderBalance, @SenderNewBalance,
            @ReferenceId, 'Transfer_Out', @Description, @Now
        );

        -- 2. Credit to Receiver
        INSERT INTO WalletTransactions (
            Id, WalletId, Amount, Type,
            BalanceBefore, BalanceAfter,
            ReferenceId, ReferenceType, Description, CreatedAtUtc
        )
        VALUES (
            @ReceiverTxId, @ReceiverWalletId, @Amount, 'Credit',
            @ReceiverBalance, @ReceiverNewBalance,
            @ReferenceId, 'Transfer_In', @Description, @Now
        );

    COMMIT TRANSACTION;

    -- Return Transfer Result
    SELECT
        SenderTransactionId = @SenderTxId,
        ReceiverTransactionId = @ReceiverTxId,
        SenderWalletId = @SenderWalletId,
        ReceiverWalletId = @ReceiverWalletId,
        Amount = @Amount,
        SenderBalanceBefore = @SenderBalance,
        SenderBalanceAfter = @SenderNewBalance,
        ReceiverBalanceBefore = @ReceiverBalance,
        ReceiverBalanceAfter = @ReceiverNewBalance,
        CreatedAtUtc = @Now;
END;
GO

-- =========================================================================
-- 4. SCHEMA: Nexpay_PaymentDb
-- =========================================================================
USE Nexpay_PaymentDb;
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='PaymentOrders' AND xtype='U')
BEGIN
    CREATE TABLE PaymentOrders (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        OrderCode NVARCHAR(50) NOT NULL UNIQUE,
        UserId UNIQUEIDENTIFIER NOT NULL,
        CommerceOrderId UNIQUEIDENTIFIER NULL,
        Amount DECIMAL(18, 4) NOT NULL,
        Currency NVARCHAR(3) NOT NULL DEFAULT 'VND',
        Status NVARCHAR(50) NOT NULL DEFAULT 'Pending', -- Pending, Processing, Completed, Failed, Cancelled
        Description NVARCHAR(500) NULL,
        FailureReason NVARCHAR(500) NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAtUtc DATETIME2 NULL,
        OrderType NVARCHAR(50) NOT NULL DEFAULT 'Checkout', -- Checkout, TopUp, CommercePayment
        PaymentMethod NVARCHAR(50) NOT NULL DEFAULT 'InternalWallet', -- InternalWallet, VietQR, PayOS
        ExternalTransactionId NVARCHAR(100) NULL,
        QrCodeUrl NVARCHAR(1000) NULL,
        CheckoutUrl NVARCHAR(1000) NULL,
        ExpiresAtUtc DATETIME2 NULL
    );
    CREATE INDEX IX_PaymentOrders_UserId ON PaymentOrders(UserId);
    CREATE INDEX IX_PaymentOrders_OrderCode ON PaymentOrders(OrderCode);
    CREATE INDEX IX_PaymentOrders_CommerceOrderId ON PaymentOrders(CommerceOrderId);
END
ELSE IF COL_LENGTH('PaymentOrders', 'CommerceOrderId') IS NULL
BEGIN
    ALTER TABLE PaymentOrders ADD CommerceOrderId UNIQUEIDENTIFIER NULL;
    CREATE INDEX IX_PaymentOrders_CommerceOrderId ON PaymentOrders(CommerceOrderId);
END
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='PaymentAttempts' AND xtype='U')
BEGIN
    CREATE TABLE PaymentAttempts (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        PaymentOrderId UNIQUEIDENTIFIER NOT NULL,
        Method NVARCHAR(50) NOT NULL, -- 'InternalWallet', 'MockBankGateway'
        Status NVARCHAR(50) NOT NULL, -- 'Initiated', 'Success', 'Failed'
        ExternalTransactionId NVARCHAR(100) NULL,
        RawResponse NVARCHAR(MAX) NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_PaymentAttempts_PaymentOrders FOREIGN KEY (PaymentOrderId) REFERENCES PaymentOrders(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_PaymentAttempts_PaymentOrderId ON PaymentAttempts(PaymentOrderId);
END
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='OutboxMessages' AND xtype='U')
BEGIN
    CREATE TABLE OutboxMessages (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        Type NVARCHAR(255) NOT NULL,
        Content NVARCHAR(MAX) NOT NULL,
        OccurredOnUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ProcessedOnUtc DATETIME2 NULL,
        Error NVARCHAR(MAX) NULL
    );
    CREATE INDEX IX_OutboxMessages_ProcessedOnUtc ON OutboxMessages(ProcessedOnUtc);
END
GO

-- =========================================================================
-- 5. SCHEMA: Nexpay_OrderDb (Commerce / Purchasing Bounded Context)
-- =========================================================================
USE Nexpay_OrderDb;
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CommerceOrders' AND xtype='U')
BEGIN
    CREATE TABLE CommerceOrders (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        OrderCode NVARCHAR(50) NOT NULL UNIQUE,
        UserId UNIQUEIDENTIFIER NOT NULL,
        MerchantId UNIQUEIDENTIFIER NULL,
        TotalAmount DECIMAL(18, 4) NOT NULL,
        Currency NVARCHAR(3) NOT NULL DEFAULT 'VND',
        Status NVARCHAR(50) NOT NULL DEFAULT 'AwaitingPayment', -- AwaitingPayment, Paid, PaymentFailed, Cancelled
        FulfillmentStatus NVARCHAR(50) NOT NULL DEFAULT 'Unfulfilled', -- Unfulfilled, Preparing, Shipping, Delivered
        SettlementStatus NVARCHAR(50) NOT NULL DEFAULT 'None', -- None, PendingSettlement, Settled, Refunded
        RefundStatus NVARCHAR(50) NOT NULL DEFAULT 'None', -- None, Requested, Approved, Rejected
        RefundReason NVARCHAR(500) NULL,
        PaymentOrderId UNIQUEIDENTIFIER NULL,
        PaymentMethod NVARCHAR(50) NULL,
        FailureReason NVARCHAR(500) NULL,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAtUtc DATETIME2 NULL
    );
    CREATE INDEX IX_CommerceOrders_UserId ON CommerceOrders(UserId);
    CREATE INDEX IX_CommerceOrders_OrderCode ON CommerceOrders(OrderCode);
END
ELSE
BEGIN
    IF COL_LENGTH('CommerceOrders', 'FulfillmentStatus') IS NULL
        ALTER TABLE CommerceOrders ADD FulfillmentStatus NVARCHAR(50) NOT NULL DEFAULT 'Unfulfilled';
    IF COL_LENGTH('CommerceOrders', 'MerchantId') IS NULL
        ALTER TABLE CommerceOrders ADD MerchantId UNIQUEIDENTIFIER NULL;
    IF COL_LENGTH('CommerceOrders', 'SettlementStatus') IS NULL
        ALTER TABLE CommerceOrders ADD SettlementStatus NVARCHAR(50) NOT NULL DEFAULT 'None';
    IF COL_LENGTH('CommerceOrders', 'RefundStatus') IS NULL
        ALTER TABLE CommerceOrders ADD RefundStatus NVARCHAR(50) NOT NULL DEFAULT 'None';
    IF COL_LENGTH('CommerceOrders', 'RefundReason') IS NULL
        ALTER TABLE CommerceOrders ADD RefundReason NVARCHAR(500) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Products' AND xtype='U')
BEGIN
    CREATE TABLE Products (
        Id NVARCHAR(100) PRIMARY KEY,
        MerchantId UNIQUEIDENTIFIER NULL,
        Name NVARCHAR(250) NOT NULL,
        Category NVARCHAR(100) NOT NULL,
        Description NVARCHAR(1000) NOT NULL,
        Price DECIMAL(18, 4) NOT NULL,
        Stock INT NOT NULL DEFAULT 25,
        ImageUrl NVARCHAR(1000) NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAtUtc DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAtUtc DATETIME2 NULL
    );

    INSERT INTO Products (Id, MerchantId, Name, Category, Description, Price, Stock, ImageUrl, IsActive)
    VALUES
        ('prod-iphone-16', NULL, N'Apple iPhone 16 Pro Max 256GB', N'Electronics', N'Grade 5 titanium design, A18 Pro chip, and 48MP Fusion camera.', 34990000, 15, N'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-macbook-air-m3', NULL, N'MacBook Air 13" M3 16GB/512GB', N'Electronics', N'Featherlight aluminum laptop powered by Apple M3 with all-day battery.', 31990000, 12, N'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-sony-wh1000xm5', NULL, N'Sony WH-1000XM5 Wireless', N'Audio', N'Industry-leading noise cancellation with 30-hour battery life.', 7490000, 30, N'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-airpods-pro-2', NULL, N'Apple AirPods Pro (2nd Gen, USB-C)', N'Audio', N'Adaptive Audio, active noise cancellation, and MagSafe charging case.', 5790000, 40, N'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-keychron-q1', NULL, N'Keychron Q1 Pro Mechanical Keyboard', N'Electronics', N'CNC aluminum wireless mechanical keyboard with hot-swappable switches.', 4290000, 20, N'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-cloud-pro', NULL, N'Nexpay Business Plan (1 Month)', N'SaaS', N'Multi-user invoicing, payment links, and automated ledger exports.', 490000, 999, N'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-team-workspace', NULL, N'Nexpay Team Workspace (Annual)', N'SaaS', N'Unlimited team seats, role-based approvals, and priority settlement.', 4900000, 999, N'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80', 1),
        ('prod-coffee-voucher', NULL, N'Partner Coffee Gift Voucher', N'Voucher', N'Redeemable at 120+ specialty coffee shops nationwide.', 55000, 200, N'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80', 1);
END
GO

-- Bind unowned seeded products to default demo Merchant (merchant@nexpay.vn)
UPDATE Products
SET MerchantId = 'FE877A0E-8261-4510-BFB9-E5A882F59699'
WHERE MerchantId IS NULL;
GO

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CommerceOrderItems' AND xtype='U')
BEGIN
    CREATE TABLE CommerceOrderItems (
        Id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        CommerceOrderId UNIQUEIDENTIFIER NOT NULL,
        ProductId NVARCHAR(100) NOT NULL,
        ProductName NVARCHAR(250) NOT NULL,
        UnitPrice DECIMAL(18, 4) NOT NULL,
        Quantity INT NOT NULL,
        LineTotal DECIMAL(18, 4) NOT NULL,
        CONSTRAINT FK_CommerceOrderItems_CommerceOrders FOREIGN KEY (CommerceOrderId) REFERENCES CommerceOrders(Id) ON DELETE CASCADE
    );
    CREATE INDEX IX_CommerceOrderItems_CommerceOrderId ON CommerceOrderItems(CommerceOrderId);
END
GO

