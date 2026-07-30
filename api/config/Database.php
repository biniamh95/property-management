<?php
namespace Config;

use \PDO;
use \PDOException;

class Database {
    // These should ideally be inside a .env file for production SaaS
    private $host = 'localhost';
    private $db_name = 'property_management';
    private $username = 'root';
    private $password = '';
    private $charset = 'utf8mb4';
    public $conn;

    public function connect() {
        $this->conn = null;
        try {
            $dsn = "mysql:host=" . $this->host . ";dbname=" . $this->db_name . ";charset=" . $this->charset;
            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false, // Secure against SQL injection
            ];
            $this->conn = new PDO($dsn, $this->username, $this->password, $options);
        } catch(PDOException $e) {
            // Log securely, avoid leaking DB connections
            error_log("Connection Error: " . $e->getMessage());
            echo json_encode(["status" => "error", "message" => "Database connection failed."]);
            exit;
        }
        return $this->conn;
    }
}
?>
