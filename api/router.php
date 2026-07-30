<?php
// ==========================================
// Centralized API Router (MVC Entry Point)
// ==========================================
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

session_start();

require_once 'config/Database.php';
require_once 'controllers/AuthController.php';
// require_once 'controllers/LandlordController.php'; (Draft)

use Config\Database;

// Instantiate DB & connect
$database = new Database();
$db = $database->connect();

// Route parsing implementation
$route = $_GET['route'] ?? '';
$action = $_GET['action'] ?? $_POST['action'] ?? '';

if (empty($route)) {
    echo json_encode(["status" => "error", "message" => "No route specified."]);
    exit;
}

switch ($route) {
    case 'auth':
        $authController = new AuthController($db);
        if ($action === 'login') {
            $authController->login();
        } elseif ($action === 'register') {
            $authController->register();
        } elseif ($action === 'logout') {
            $authController->logout();
        } else {
            echo json_encode(["status" => "error", "message" => "Unknown auth action"]);
        }
        break;

    case 'landlord':
        // Enterprise RBAC verification layer
        if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'landlord') {
            http_response_code(403);
            echo json_encode(["status" => "error", "message" => "RBAC Access Denied: Requires Landlord Privileges."]);
            exit;
        }
        
        require_once 'controllers/LandlordController.php';
        $landlordController = new LandlordController($db, $_SESSION['user_id']);
        $landlordController->handleRequest($action);
        break;

    default:
        http_response_code(404);
        echo json_encode(["status" => "error", "message" => "API Route not found."]);
        break;
}
?>
