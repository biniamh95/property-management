<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'service') {
    echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit;
}

$action     = $_GET['action'] ?? $_POST['action'] ?? '';
$service_id = $_SESSION['user_id'];

switch ($action) {

case 'get_tasks':
    $status = $_GET['status'] ?? '';
    $sql = "
        SELECT m.*, u.unit_number, p.name as property_name, p.address,
            usr.name as tenant_name, usr.phone as tenant_phone
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        LEFT JOIN tenants t ON m.tenant_id=t.id
        LEFT JOIN users usr ON t.user_id=usr.id
        WHERE m.assigned_to=?
    ";
    $params = [$service_id];
    if ($status) { $sql .= " AND m.status=?"; $params[] = $status; }
    $sql .= " ORDER BY FIELD(m.priority,'urgent','high','medium','low'), m.created_at DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'get_stats':
    $stmt = $pdo->prepare("SELECT status, COUNT(*) as count FROM maintenance_requests WHERE assigned_to=? GROUP BY status");
    $stmt->execute([$service_id]);
    $rows = $stmt->fetchAll();
    $stats = ['pending'=>0,'approved'=>0,'in_progress'=>0,'completed'=>0,'rejected'=>0];
    foreach ($rows as $r) $stats[$r['status']] = (int)$r['count'];
    echo json_encode(['status'=>'success','stats'=>$stats]);
    break;

case 'update_status':
    $task_id = (int)($_POST['task_id'] ?? 0);
    $status  = $_POST['status'] ?? '';
    $notes   = trim($_POST['notes'] ?? '');
    $cost    = (float)($_POST['actual_cost'] ?? 0);
    $valid   = ['in_progress','completed'];
    if (!in_array($status,$valid)) { echo json_encode(['status'=>'error','message'=>'Invalid status']); break; }
    $check = $pdo->prepare("SELECT id,tenant_id FROM maintenance_requests WHERE id=? AND assigned_to=?");
    $check->execute([$task_id,$service_id]);
    $task = $check->fetch();
    if (!$task) { echo json_encode(['status'=>'error','message'=>'Task not found']); break; }
    $resolved = ($status==='completed') ? 'NOW()' : 'NULL';
    $stmt = $pdo->prepare("UPDATE maintenance_requests SET status=?,actual_cost=?,notes=?,resolved_at=$resolved WHERE id=?");
    $stmt->execute([$status,$cost,$notes,$task_id]);
    if ($status === 'completed' && $task['tenant_id']) {
        $tq = $pdo->prepare("SELECT user_id FROM tenants WHERE id=?");
        $tq->execute([$task['tenant_id']]);
        $tuid = $tq->fetch()['user_id'] ?? null;
        if ($tuid) create_notification($pdo,$tuid,'maintenance','Maintenance Completed','Your maintenance request has been resolved!','../pages/tenant_dashboard.html');
    }
    echo json_encode(['status'=>'success','message'=>'Task updated']);
    break;

case 'get_notifications':
    $stmt = $pdo->prepare("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20");
    $stmt->execute([$service_id]);
    $n = $stmt->fetchAll();
    echo json_encode(['status'=>'success','data'=>$n,'unread_count'=>count(array_filter($n,fn($x)=>!$x['is_read']))]);
    break;

case 'mark_notifications_read':
    $pdo->prepare("UPDATE notifications SET is_read=1 WHERE user_id=?")->execute([$service_id]);
    echo json_encode(['status'=>'success']);
    break;

default:
    echo json_encode(['status'=>'error','message'=>'Invalid action']);
}
