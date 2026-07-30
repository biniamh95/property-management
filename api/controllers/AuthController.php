<?php
require_once 'config/Database.php';

class AuthController {
    private $conn;

    public function __construct($db) {
        $this->conn = $db;
    }

    public function login() {
        $email = $_POST['email'] ?? '';
        $password = $_POST['password'] ?? '';

        if (empty($email) || empty($password)) {
            echo json_encode(["status" => "error", "message" => "Missing credentials"]);
            return;
        }

        $stmt = $this->conn->prepare("SELECT id, name, password_hash, role FROM users WHERE email = ? AND status = 'active'");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && password_verify($password, $user['password_hash'])) {
            // Enterprise session hijacking defense: regenerate session ID
            session_regenerate_id(true);
            
            $_SESSION['user_id'] = $user['id'];
            $_SESSION['role'] = $user['role'];
            $_SESSION['name'] = $user['name'];
            
            echo json_encode([
                "status" => "success", 
                "message" => "Login successful",
                "data" => [
                    "id" => $user['id'],
                    "name" => $user['name'],
                    "role" => $user['role']
                ]
            ]);
        } else {
            // Anti-brute force: Standardized error message
            echo json_encode(["status" => "error", "message" => "Invalid credentials or inactive account"]);
        }
    }

    public function register() {
        $name = $_POST['name'] ?? '';
        $email = $_POST['email'] ?? '';
        $password = $_POST['password'] ?? '';
        $role = $_POST['role'] ?? 'tenant'; 

        if (empty($name) || empty($email) || empty($password)) {
            echo json_encode(["status" => "error", "message" => "All fields required"]);
            return;
        }

        // Validate explicitly acceptable roles (RBAC strictness)
        if (!in_array($role, ['landlord', 'tenant', 'service_provider'])) {
            $role = 'tenant';
        }

        // Check if email already registered
        $check = $this->conn->prepare("SELECT id FROM users WHERE email = ?");
        $check->execute([$email]);
        if ($check->fetch()) {
            echo json_encode(["status" => "error", "message" => "Email already registered"]);
            return;
        }

        // BCRYPT password hashing (Enterprise Security)
        $hashed_password = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);

        $stmt = $this->conn->prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)");
        if ($stmt->execute([$name, $email, $hashed_password, $role])) {
            echo json_encode(["status" => "success", "message" => "Registration successful"]);
        } else {
            echo json_encode(["status" => "error", "message" => "Server error during registration"]);
        }
    }

    public function logout() {
        session_unset();
        session_destroy();
        echo json_encode(["status" => "success", "message" => "Logged out securely"]);
    }
}
?>
