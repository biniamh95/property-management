<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    echo json_encode(['status'=>'error','message'=>'Unauthorized']); exit;
}

$action  = $_GET['action'] ?? $_POST['action'] ?? '';
$user_id = $_SESSION['user_id'];
$role    = $_SESSION['role'];

switch ($action) {

case 'get_contacts':
    if ($role === 'landlord') {
        $stmt = $pdo->prepare("
            SELECT DISTINCT u.id, u.name, u.email, u.role,
                (SELECT COUNT(*) FROM messages m WHERE m.sender_id=u.id AND m.receiver_id=? AND m.is_read=0) as unread
            FROM users u
            WHERE u.role IN ('tenant','service') AND u.status='active' AND u.id != ?
            ORDER BY u.role, u.name
        ");
        $stmt->execute([$user_id,$user_id]);
    } elseif ($role === 'tenant') {
        $stmt = $pdo->prepare("
            SELECT u.id, u.name, u.email, u.role,
                (SELECT COUNT(*) FROM messages m WHERE m.sender_id=u.id AND m.receiver_id=? AND m.is_read=0) as unread
            FROM tenants t
            JOIN units un ON t.unit_id=un.id
            JOIN properties p ON un.property_id=p.id
            JOIN users u ON p.landlord_id=u.id
            WHERE t.user_id=?
        ");
        $stmt->execute([$user_id,$user_id]);
    } else {
        $stmt = $pdo->prepare("
            SELECT DISTINCT u.id, u.name, u.email, u.role,
                (SELECT COUNT(*) FROM messages m WHERE m.sender_id=u.id AND m.receiver_id=? AND m.is_read=0) as unread
            FROM users u
            WHERE u.role='landlord' AND u.status='active' AND u.id!=?
        ");
        $stmt->execute([$user_id,$user_id]);
    }
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'get_messages':
    $other_id = (int)($_GET['other_id'] ?? 0);
    if (!$other_id) { echo json_encode(['status'=>'error','message'=>'other_id required']); break; }
    $stmt = $pdo->prepare("
        SELECT m.*, u.name as sender_name, u.role as sender_role
        FROM messages m JOIN users u ON m.sender_id=u.id
        WHERE (m.sender_id=? AND m.receiver_id=?) OR (m.sender_id=? AND m.receiver_id=?)
        ORDER BY m.created_at ASC
    ");
    $stmt->execute([$user_id,$other_id,$other_id,$user_id]);
    $msgs = $stmt->fetchAll();
    // Mark as read
    $pdo->prepare("UPDATE messages SET is_read=1 WHERE receiver_id=? AND sender_id=?")->execute([$user_id,$other_id]);
    echo json_encode(['status'=>'success','data'=>$msgs]);
    break;

case 'send_message':
    $receiver_id = (int)($_POST['receiver_id'] ?? 0);
    $message     = trim($_POST['message'] ?? '');
    if (!$receiver_id||!$message) { echo json_encode(['status'=>'error','message'=>'receiver_id and message required']); break; }
    $stmt = $pdo->prepare("INSERT INTO messages (sender_id,receiver_id,message) VALUES (?,?,?)");
    $stmt->execute([$user_id,$receiver_id,$message]);
    $mid = $pdo->lastInsertId();
    create_notification($pdo,$receiver_id,'message','New Message',$_SESSION['name'].': '.substr($message,0,60),'#');
    echo json_encode(['status'=>'success','message'=>'Sent','id'=>$mid]);
    break;

case 'get_unread_count':
    $stmt = $pdo->prepare("SELECT COUNT(*) as cnt FROM messages WHERE receiver_id=? AND is_read=0");
    $stmt->execute([$user_id]);
    echo json_encode(['status'=>'success','count'=>(int)$stmt->fetch()['cnt']]);
    break;

default:
    echo json_encode(['status'=>'error','message'=>'Invalid action']);
}
