<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['status'=>'error','message'=>'Method not allowed']); exit;
}

$email    = trim($_POST['email'] ?? '');
$password = $_POST['password'] ?? '';

if (!$email || !$password) {
    echo json_encode(['status'=>'error','message'=>'Email and password are required']); exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['status'=>'error','message'=>'Invalid email format']); exit;
}

$stmt = $pdo->prepare("SELECT id,name,email,password_hash,role,status FROM users WHERE email=?");
$stmt->execute([$email]);
$user = $stmt->fetch();

if (!$user || !password_verify($password, $user['password_hash'])) {
    echo json_encode(['status'=>'error','message'=>'Invalid email or password']); exit;
}

if ($user['status'] !== 'active') {
    echo json_encode(['status'=>'error','message'=>'Your account is inactive. Please contact support.']); exit;
}

$_SESSION['user_id'] = $user['id'];
$_SESSION['role']    = $user['role'];
$_SESSION['name']    = $user['name'];

$pdo->prepare("UPDATE users SET last_login=NOW() WHERE id=?")->execute([$user['id']]);
audit_log($pdo,$user['id'],'login','user',$user['id'],'User logged in');

$redirects = [
    'admin'    => '../pages/admin_dashboard.html',
    'landlord' => '../pages/overview.html',
    'tenant'   => '../pages/tenant_dashboard.html',
    'service'  => '../pages/service_dashboard.html',
];

echo json_encode([
    'status'   => 'success',
    'message'  => 'Login successful',
    'user'     => ['id'=>$user['id'],'name'=>$user['name'],'email'=>$user['email'],'role'=>$user['role']],
    'redirect' => $redirects[$user['role']] ?? '../pages/overview.html',
]);
