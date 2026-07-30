<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (isset($_SESSION['user_id'])) {
    audit_log($pdo, $_SESSION['user_id'], 'logout', 'user', $_SESSION['user_id'], 'User logged out');
}

session_destroy();
echo json_encode(['status'=>'success','message'=>'Logged out successfully']);
