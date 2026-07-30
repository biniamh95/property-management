<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized']); exit;
}

$action = $_GET['action'] ?? $_POST['action'] ?? '';

switch ($action) {

case 'get_stats':
    // Count per role
    $stmt = $pdo->prepare("SELECT role, COUNT(*) as cnt FROM users GROUP BY role");
    $stmt->execute();
    $rows  = $stmt->fetchAll();
    $stats = ['total'=>0,'admin'=>0,'landlord'=>0,'tenant'=>0,'service'=>0];
    foreach ($rows as $r) {
        $stats[$r['role']] = (int)$r['cnt'];
        $stats['total']   += (int)$r['cnt'];
    }

    // Recent registrations
    $stmt2 = $pdo->prepare("SELECT id,name,email,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 10");
    $stmt2->execute();

    echo json_encode(['status'=>'success','stats'=>$stats,'recent'=>$stmt2->fetchAll()]);
    break;

case 'get_users':
    $stmt = $pdo->prepare("SELECT id,name,email,role,phone,status,last_login,created_at FROM users ORDER BY created_at DESC");
    $stmt->execute();
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'toggle_user':
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    $valid  = ['active','inactive','banned'];
    if (!$id || !in_array($status, $valid)) {
        echo json_encode(['status'=>'error','message'=>'Invalid data']); break;
    }
    // Can't ban yourself
    if ($id === (int)$_SESSION['user_id']) {
        echo json_encode(['status'=>'error','message'=>'Cannot change your own status']); break;
    }
    $pdo->prepare("UPDATE users SET status=? WHERE id=?")->execute([$status, $id]);
    audit_log($pdo, $_SESSION['user_id'], 'toggle_user', 'user', $id, "Set user $id to $status");
    echo json_encode(['status'=>'success','message'=>"User status updated to $status"]);
    break;

case 'get_platform_stats':
    $props    = $pdo->query("SELECT COUNT(*) as c FROM properties")->fetch()['c'];
    $units    = $pdo->query("SELECT COUNT(*) as c FROM units")->fetch()['c'];
    $tenants  = $pdo->query("SELECT COUNT(*) as c FROM tenants")->fetch()['c'];
    $payments = $pdo->query("SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE status='paid'")->fetch()['total'];
    $maint    = $pdo->query("SELECT COUNT(*) as c FROM maintenance_requests WHERE status='pending'")->fetch()['c'];

    echo json_encode(['status'=>'success','data'=>[
        'properties' => (int)$props,
        'units'      => (int)$units,
        'tenants'    => (int)$tenants,
        'total_paid' => (float)$payments,
        'pending_maintenance' => (int)$maint,
    ]]);
    break;

default:
    echo json_encode(['status'=>'error','message'=>'Invalid action']);
}
