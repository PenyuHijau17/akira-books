# RANCANGAN STRUKTUR DATABASE (ERD) — MAIN BRANCH
## AKIRA BOOKS
> **Catatan Arsip (`e-commerce`):** Tabel terkait transaksi online (`Cart`, `CartItem`, `Order`, `OrderItem`, `OrderStatusHistory`, `QrisConfig`, `PaymentEvidence`, `OrderPaymentAllocation`, `RefundRecord`, dan `ScheduledReminder`) telah **diarsipkan ke branch `e-commerce`** dan tidak lagi menjadi bagian dari alur aktif branch `main`.
```text
User {
    string id PK
    string email UK
    string passwordHash
    string name
    string whatsapp
    enum role "CUSTOMER | ADMIN_BIASA | ADMIN_UTAMA"
    boolean isActive
    string deactivationReason
    datetime deletionRequestedAt
}
Session {
    string id PK
    string userId FK
    string tokenHash UK
    datetime expiresAt
}
OtpAndRecoveryToken {
    string id PK
    string userId FK
    string codeHash
    enum type "OTP_SENSITIF | RESET_PASSWORD | RECOVERY_ADMIN"
    int failedAttempts
    datetime expiresAt
    datetime usedAt
}
Book {
    string id PK
    string code UK
    string title
    string author
    string publisher
    int publishYear
    string imageUrl
    string description
    int sellingPrice
    int costPrice "Rahasia: Khusus Admin Utama"
    int stockTotal "Stok agregat >= 0"
    enum status "TERSEDIA | TERJUAL | NONAKTIF"
}
Category {
    string id PK
    string name UK
}
BookCategory {
    string bookId PK, FK
    string categoryId PK, FK
}
BookCostHistory {
    string id PK
    string bookId FK
    int oldCostPrice
    int newCostPrice
    string reason
    string changedById FK
    datetime createdAt
}
BannerSubmission {
    string id PK
    string imageUrl
    string targetUrl
    string title
    string description
    string submittedById FK
    enum status "MENUNGGU_PERSETUJUAN | DISETUJUI | DITOLAK | DIBATALKAN"
    string rejectionReason "Tersembunyi dari Admin Biasa"
    datetime createdAt
}
Banner {
    string id PK
    string imageUrl
    string targetUrl
    string title
    string description
    int displayOrder
    boolean isActive "Maks. 7 aktif bersamaan"
    datetime createdAt
}
OfflineSale {
    string id PK
    string idempotencyKey UK
    string recordedById FK
    enum status "SELESAI"
    string note
    datetime soldAt
}
OfflineSaleItem {
    string id PK
    string offlineSaleId FK
    string bookId FK
    string snapshotTitle
    string snapshotCode
    int quantity
    int actualSellingPrice
    int snapshotCostPrice "Rahasia: Khusus Admin Utama"
    int subtotal
}
OfflinePriceCorrection {
    string id PK
    string offlineSaleId FK
    int oldPrice
    int newPrice
    string reason
    string proposedById FK
    string approvedById FK
    enum status "PENDING | DISETUJUI | DITOLAK"
}
StoreStatus {
    string id PK
    boolean isOpen
    string activeClosureReason
    datetime updatedAt
}
StoreClosureHistory {
    string id PK
    datetime closedAt
    datetime reopenedAt
    string actorNameSnapshot
    string actorRoleSnapshot
    string lastReason
}
Notification {
    string id PK
    string userId FK
    string groupKey
    string kategori
    string entitasId
    string message
    json metadata
    boolean isRead
    datetime readAt
    datetime createdAt
}
NotificationOutbox {
    string id PK
    string deliveryKey UK
    int attempts
    int maxAttempts
    datetime nextAttemptAt
    boolean escalationNotified
}
BackupArsip {
    string id PK
    string filename
    string checksumSha256
    enum status "TERSEDIA | DIHAPUS"
    datetime createdAt
}
AdminAuditLog {
    string id PK
    string actorId FK
    string actorRoleSnapshot
    string action
    string targetEntity
    string targetId
    json oldValue
    json newValue
    string reason
    datetime createdAt "Append-only / Immutable"
}


