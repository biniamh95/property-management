<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'tenant') {
    echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit;
}

$action        = $_GET['action'] ?? $_POST['action'] ?? '';
$tenant_user_id = $_SESSION['user_id'];

$stmt = $pdo->prepare("SELECT id,unit_id,lease_id FROM tenants WHERE user_id=?");
$stmt->execute([$tenant_user_id]);
$tenant = $stmt->fetch();

switch ($action) {

case 'get_dashboard':
    if (!$tenant) { echo json_encode(['status'=>'success','data'=>null]); break; }
    $stmt = $pdo->prepare("
        SELECT u.unit_number, u.rent_amount, u.bedrooms, u.bathrooms, u.sqft,
            p.name as property_name, p.address,
            l.start_date, l.end_date, l.monthly_rent, l.status as lease_status,
            DATEDIFF(l.end_date, CURDATE()) as days_remaining
        FROM units u
        JOIN properties p ON u.property_id=p.id
        LEFT JOIN leases l ON l.id=?
        WHERE u.id=?
    ");
    $stmt->execute([$tenant['lease_id'],$tenant['unit_id']]);
    $unit = $stmt->fetch();
    // Unpaid balance
    $stmt2 = $pdo->prepare("SELECT COALESCE(SUM(amount),0) as balance FROM payments WHERE tenant_id=? AND status IN ('pending','overdue')");
    $stmt2->execute([$tenant['id']]);
    $balance = $stmt2->fetch()['balance'];
    // Pending maintenance
    $stmt3 = $pdo->prepare("SELECT COUNT(*) as cnt FROM maintenance_requests WHERE tenant_id=? AND status NOT IN ('completed','rejected')");
    $stmt3->execute([$tenant['id']]);
    $open_maint = $stmt3->fetch()['cnt'];
    echo json_encode(['status'=>'success','data'=>array_merge($unit??[],[
        'balance'=>(float)$balance,
        'open_maintenance'=>(int)$open_maint,
        'tenant_id'=>$tenant['id'],
    ])]);
    break;

case 'get_payments':
    if (!$tenant) { echo json_encode(['status'=>'success','data',[]]); break; }
    $stmt = $pdo->prepare("SELECT * FROM payments WHERE tenant_id=? ORDER BY created_at DESC");
    $stmt->execute([$tenant['id']]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'pay_rent':
    if (!$tenant) { echo json_encode(['status'=>'error','message'=>'Not assigned to a unit']); break; }
    $amount  = (float)($_POST['amount'] ?? 0);
    $method  = $_POST['payment_method'] ?? 'cash';
    $ref     = trim($_POST['reference'] ?? '');
    if ($amount <= 0) { echo json_encode(['status'=>'error','message'=>'Invalid amount']); break; }
    $stmt = $pdo->prepare("INSERT INTO payments (tenant_id,lease_id,amount,payment_type,status,due_date,paid_date,payment_method,reference) VALUES (?,?,?,'rent','paid',CURDATE(),CURDATE(),?,?)");
    $stmt->execute([$tenant['id'],$tenant['lease_id'],$amount,$method,$ref]);
    $pid = $pdo->lastInsertId();
    // Notify landlord
    $landlord_stmt = $pdo->prepare("SELECT landlord_id FROM leases WHERE id=?");
    $landlord_stmt->execute([$tenant['lease_id']]);
    $lid = $landlord_stmt->fetch()['landlord_id'] ?? null;
    if ($lid) create_notification($pdo,$lid,'payment','Rent Payment Received',"Tenant paid $$amount rent.",'../pages/financials.html');
    echo json_encode(['status'=>'success','message'=>'Payment of $'.$amount.' recorded','id'=>$pid]);
    break;

case 'get_maintenance':
    if (!$tenant) { echo json_encode(['status'=>'success','data'=>[]]); break; }
    $stmt = $pdo->prepare("
        SELECT m.*, u.unit_number, p.name as property_name, sv.name as assigned_name
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        LEFT JOIN users sv ON m.assigned_to=sv.id
        WHERE m.tenant_id=?
        ORDER BY m.created_at DESC
    ");
    $stmt->execute([$tenant['id']]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'submit_maintenance':
    if (!$tenant) { echo json_encode(['status'=>'error','message'=>'Not assigned to a unit']); break; }
    $title    = trim($_POST['title'] ?? '');
    $issue    = trim($_POST['issue'] ?? '');
    $priority = $_POST['priority'] ?? 'medium';
    $category = $_POST['category'] ?? 'other';
    if (!$title||!$issue) { echo json_encode(['status'=>'error','message'=>'Title and description required']); break; }
    $stmt = $pdo->prepare("INSERT INTO maintenance_requests (tenant_id,unit_id,title,issue,priority,category) VALUES (?,?,?,?,?,?)");
    $stmt->execute([$tenant['id'],$tenant['unit_id'],$title,$issue,$priority,$category]);
    $mid = $pdo->lastInsertId();
    // Notify landlord
    $lq = $pdo->prepare("SELECT l.landlord_id FROM leases l WHERE l.id=?");
    $lq->execute([$tenant['lease_id']]);
    $lid = $lq->fetch()['landlord_id'] ?? null;
    if ($lid) create_notification($pdo,$lid,'maintenance','New Maintenance Request',"$title — Priority: $priority",'../pages/maintenance.html');
    echo json_encode(['status'=>'success','message'=>'Maintenance request submitted','id'=>$mid]);
    break;

case 'get_notifications':
    $stmt = $pdo->prepare("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20");
    $stmt->execute([$tenant_user_id]);
    $n = $stmt->fetchAll();
    $unread = count(array_filter($n, fn($x)=>!$x['is_read']));
    echo json_encode(['status'=>'success','data'=>$n,'unread_count'=>$unread]);
    break;

case 'mark_notifications_read':
    $pdo->prepare("UPDATE notifications SET is_read=1 WHERE user_id=?")->execute([$tenant_user_id]);
    echo json_encode(['status'=>'success']);
    break;

default:
    echo json_encode(['status'=>'error','message'=>'Invalid action']);
}
