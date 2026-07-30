<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(['status'=>'error','message'=>'Method not allowed']); exit;
}

$name     = trim($_POST['name'] ?? '');
$email    = trim($_POST['email'] ?? '');
$password = $_POST['password'] ?? '';
$role     = $_POST['role'] ?? 'tenant';
$phone    = trim($_POST['phone'] ?? '');

$allowed_roles = ['landlord','tenant','service'];

if (!$name||!$email||!$password) {
    echo json_encode(['status'=>'error','message'=>'All fields are required']); exit;
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(['status'=>'error','message'=>'Invalid email format']); exit;
}
if (strlen($password) < 8) {
    echo json_encode(['status'=>'error','message'=>'Password must be at least 8 characters']); exit;
}
if (!in_array($role, $allowed_roles)) {
    echo json_encode(['status'=>'error','message'=>'Invalid role selected']); exit;
}

$check = $pdo->prepare("SELECT id FROM users WHERE email=?");
$check->execute([$email]);
if ($check->fetch()) {
    echo json_encode(['status'=>'error','message'=>'An account with this email already exists']); exit;
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$stmt = $pdo->prepare("INSERT INTO users (name,email,password_hash,role,phone,status) VALUES (?,?,?,?,?,'active')");
$stmt->execute([$name,$email,$hash,$role,$phone]);
$user_id = $pdo->lastInsertId();

$_SESSION['user_id'] = $user_id;
$_SESSION['role']    = $role;
$_SESSION['name']    = $name;

audit_log($pdo,$user_id,'register','user',$user_id,"New $role registered: $name");

$redirects = [
    'landlord' => '../pages/overview.html',
    'tenant'   => '../pages/tenant_dashboard.html',
    'service'  => '../pages/service_dashboard.html',
];

echo json_encode([
    'status'   => 'success',
    'message'  => 'Account created successfully',
    'user'     => ['id'=>$user_id,'name'=>$name,'email'=>$email,'role'=>$role],
    'redirect' => $redirects[$role],
]);
