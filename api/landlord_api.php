<?php
require_once 'includes/cors.php';
session_start();
require_once 'includes/db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'landlord') {
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized']);
    exit;
}

$action      = $_GET['action'] ?? $_POST['action'] ?? '';
$landlord_id = $_SESSION['user_id'];

switch ($action) {

// ============================================================
// DASHBOARD STATS
// ============================================================
case 'get_stats':
    // Auto-expire leases that have passed their end date
    $pdo->prepare("UPDATE leases SET status='expired' WHERE status='active' AND end_date < CURDATE()")->execute();
    $pdo->prepare("UPDATE units u JOIN tenants t ON t.unit_id=u.id JOIN leases l ON t.lease_id=l.id SET u.status='vacant' WHERE l.status='expired' AND u.status='occupied'")->execute();

    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM properties WHERE landlord_id=?");
    $stmt->execute([$landlord_id]);
    $props = $stmt->fetch()['count'];

    $stmt = $pdo->prepare("
        SELECT COUNT(*) as count FROM tenants t
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=?
    ");
    $stmt->execute([$landlord_id]);
    $tenants = $stmt->fetch()['count'];

    $stmt = $pdo->prepare("
        SELECT COUNT(*) as count FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND m.status='pending'
    ");
    $stmt->execute([$landlord_id]);
    $maintenance = $stmt->fetch()['count'];

    $stmt = $pdo->prepare("
        SELECT COUNT(*) as total, SUM(CASE WHEN status='occupied' THEN 1 ELSE 0 END) as occupied
        FROM units u JOIN properties p ON u.property_id=p.id WHERE p.landlord_id=?
    ");
    $stmt->execute([$landlord_id]);
    $unitStats = $stmt->fetch();

    $stmt = $pdo->prepare("
        SELECT COALESCE(SUM(value_estimate),0) as total_value FROM properties WHERE landlord_id=?
    ");
    $stmt->execute([$landlord_id]);
    $portfolio = $stmt->fetch()['total_value'];

    $stmt = $pdo->prepare("
        SELECT COALESCE(SUM(py.amount),0) as monthly
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND py.status='paid'
        AND MONTH(py.paid_date)=MONTH(CURDATE()) AND YEAR(py.paid_date)=YEAR(CURDATE())
    ");
    $stmt->execute([$landlord_id]);
    $monthly_revenue = $stmt->fetch()['monthly'];

    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM vehicles WHERE landlord_id=?");
    $stmt->execute([$landlord_id]);
    $vehicles = $stmt->fetch()['count'];

    $stmt = $pdo->prepare("SELECT COUNT(*) as count FROM equipment WHERE landlord_id=?");
    $stmt->execute([$landlord_id]);
    $equipment = $stmt->fetch()['count'];

    $occupancy = ($unitStats['total'] > 0) ? round(($unitStats['occupied'] / $unitStats['total']) * 100, 1) : 0;

    echo json_encode(['status'=>'success','stats'=>[
        'properties'     => (int)$props,
        'tenants'        => (int)$tenants,
        'maintenance'    => (int)$maintenance,
        'total_units'    => (int)$unitStats['total'],
        'occupied_units' => (int)$unitStats['occupied'],
        'occupancy_rate' => $occupancy,
        'portfolio_value'=> (float)$portfolio,
        'monthly_revenue'=> (float)$monthly_revenue,
        'vehicles'       => (int)$vehicles,
        'equipment'      => (int)$equipment,
    ]]);
    break;

// ============================================================
// PROPERTIES CRUD
// ============================================================
case 'get_properties':
    $stmt = $pdo->prepare("
        SELECT p.*,
            COUNT(DISTINCT u.id) as unit_count,
            COUNT(DISTINCT CASE WHEN u.status='occupied' THEN u.id END) as occupied_count,
            COALESCE(SUM(u.rent_amount * CASE WHEN u.status='occupied' THEN 1 ELSE 0 END),0) as monthly_income
        FROM properties p
        LEFT JOIN units u ON u.property_id=p.id
        WHERE p.landlord_id=?
        GROUP BY p.id
        ORDER BY p.created_at DESC
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_property':
    $name     = trim($_POST['name'] ?? '');
    $address  = trim($_POST['address'] ?? '');
    $city     = trim($_POST['city'] ?? '');
    $state    = trim($_POST['state'] ?? '');
    $zip      = trim($_POST['zip'] ?? '');
    $type     = $_POST['property_type'] ?? 'residential';
    $value    = (float)($_POST['value_estimate'] ?? 0);
    $desc     = trim($_POST['description'] ?? '');
    $valid_types = ['residential','commercial','industrial','land'];
    if (!$name || !$address) { echo json_encode(['status'=>'error','message'=>'Name and address are required']); break; }
    if (!in_array($type, $valid_types)) $type = 'residential';
    $stmt = $pdo->prepare("INSERT INTO properties (landlord_id,name,address,city,state,zip,property_type,value_estimate,description) VALUES (?,?,?,?,?,?,?,?,?)");
    $stmt->execute([$landlord_id,$name,$address,$city,$state,$zip,$type,$value,$desc]);
    $new_id = $pdo->lastInsertId();
    audit_log($pdo,$landlord_id,'add_property','property',$new_id,"Added property: $name");
    echo json_encode(['status'=>'success','message'=>'Property added successfully','id'=>$new_id]);
    break;

case 'update_property':
    $id       = (int)($_POST['id'] ?? 0);
    $name     = trim($_POST['name'] ?? '');
    $address  = trim($_POST['address'] ?? '');
    $city     = trim($_POST['city'] ?? '');
    $state    = trim($_POST['state'] ?? '');
    $zip      = trim($_POST['zip'] ?? '');
    $type     = $_POST['property_type'] ?? 'residential';
    $value    = (float)($_POST['value_estimate'] ?? 0);
    $desc     = trim($_POST['description'] ?? '');
    $status   = $_POST['status'] ?? 'active';
    $check = $pdo->prepare("SELECT id FROM properties WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Property not found']); break; }
    $stmt = $pdo->prepare("UPDATE properties SET name=?,address=?,city=?,state=?,zip=?,property_type=?,value_estimate=?,description=?,status=? WHERE id=?");
    $stmt->execute([$name,$address,$city,$state,$zip,$type,$value,$desc,$status,$id]);
    audit_log($pdo,$landlord_id,'update_property','property',$id,"Updated property: $name");
    echo json_encode(['status'=>'success','message'=>'Property updated']);
    break;

case 'delete_property':
    $id = (int)($_POST['id'] ?? 0);
    $check = $pdo->prepare("SELECT id,name FROM properties WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    $prop = $check->fetch();
    if (!$prop) { echo json_encode(['status'=>'error','message'=>'Property not found']); break; }
    $pdo->prepare("DELETE FROM properties WHERE id=?")->execute([$id]);
    audit_log($pdo,$landlord_id,'delete_property','property',$id,"Deleted property: ".$prop['name']);
    echo json_encode(['status'=>'success','message'=>'Property deleted']);
    break;

// ============================================================
// UNITS CRUD
// ============================================================
case 'get_units':
    $prop_id = (int)($_GET['property_id'] ?? 0);
    if ($prop_id) {
        $verify = $pdo->prepare("SELECT id FROM properties WHERE id=? AND landlord_id=?");
        $verify->execute([$prop_id,$landlord_id]);
        if (!$verify->fetch()) { echo json_encode(['status'=>'error','message'=>'Unauthorized']); break; }
        $stmt = $pdo->prepare("
            SELECT u.*, p.name as property_name,
                usr.name as tenant_name, usr.email as tenant_email, usr.phone as tenant_phone
            FROM units u
            JOIN properties p ON u.property_id=p.id
            LEFT JOIN tenants t ON t.unit_id=u.id
            LEFT JOIN users usr ON t.user_id=usr.id
            WHERE u.property_id=?
            ORDER BY u.unit_number
        ");
        $stmt->execute([$prop_id]);
    } else {
        $stmt = $pdo->prepare("
            SELECT u.*, p.name as property_name,
                usr.name as tenant_name, usr.email as tenant_email, usr.phone as tenant_phone
            FROM units u
            JOIN properties p ON u.property_id=p.id
            LEFT JOIN tenants t ON t.unit_id=u.id
            LEFT JOIN users usr ON t.user_id=usr.id
            WHERE p.landlord_id=?
            ORDER BY p.name, u.unit_number
        ");
        $stmt->execute([$landlord_id]);
    }
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_unit':
    $prop_id = (int)($_POST['property_id'] ?? 0);
    $unit_no = trim($_POST['unit_number'] ?? '');
    $rent    = (float)($_POST['rent_amount'] ?? 0);
    $deposit = (float)($_POST['deposit_amount'] ?? 0);
    $floor   = (isset($_POST['floor']) && $_POST['floor'] !== '') ? (int)$_POST['floor'] : null;
    $beds    = (int)($_POST['bedrooms'] ?? 1);
    $baths   = (int)($_POST['bathrooms'] ?? 1);
    $sqft    = (isset($_POST['sqft']) && $_POST['sqft'] !== '') ? (int)$_POST['sqft'] : null;
    $check = $pdo->prepare("SELECT id FROM properties WHERE id=? AND landlord_id=?");
    $check->execute([$prop_id,$landlord_id]);
    if (!$check->fetch() || !$unit_no || $rent <= 0) { echo json_encode(['status'=>'error','message'=>'Invalid data']); break; }
    $stmt = $pdo->prepare("INSERT INTO units (property_id,unit_number,floor,bedrooms,bathrooms,sqft,rent_amount,deposit_amount) VALUES (?,?,?,?,?,?,?,?)");
    $stmt->execute([$prop_id,$unit_no,$floor,$beds,$baths,$sqft,$rent,$deposit]);
    $uid = $pdo->lastInsertId();
    audit_log($pdo,$landlord_id,'add_unit','unit',$uid,"Added unit $unit_no");
    echo json_encode(['status'=>'success','message'=>'Unit added','id'=>$uid]);
    break;

case 'update_unit':
    $id      = (int)($_POST['id'] ?? 0);
    $unit_no = trim($_POST['unit_number'] ?? '');
    $rent    = (float)($_POST['rent_amount'] ?? 0);
    $deposit = (float)($_POST['deposit_amount'] ?? 0);
    $beds    = (int)($_POST['bedrooms'] ?? 1);
    $baths   = (int)($_POST['bathrooms'] ?? 1);
    $sqft    = (isset($_POST['sqft']) && $_POST['sqft'] !== '') ? (int)$_POST['sqft'] : null;
    $status  = $_POST['status'] ?? 'vacant';
    $check = $pdo->prepare("SELECT u.id FROM units u JOIN properties p ON u.property_id=p.id WHERE u.id=? AND p.landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Unit not found']); break; }
    $stmt = $pdo->prepare("UPDATE units SET unit_number=?,rent_amount=?,deposit_amount=?,bedrooms=?,bathrooms=?,sqft=?,status=? WHERE id=?");
    $stmt->execute([$unit_no,$rent,$deposit,$beds,$baths,$sqft,$status,$id]);
    echo json_encode(['status'=>'success','message'=>'Unit updated']);
    break;

case 'delete_unit':
    $id = (int)($_POST['id'] ?? 0);
    $check = $pdo->prepare("SELECT u.id FROM units u JOIN properties p ON u.property_id=p.id WHERE u.id=? AND p.landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Unit not found']); break; }
    $pdo->prepare("DELETE FROM units WHERE id=?")->execute([$id]);
    echo json_encode(['status'=>'success','message'=>'Unit deleted']);
    break;


// ============================================================
// TENANTS CRUD
// ============================================================
case 'get_tenants':
    $stmt = $pdo->prepare("
        SELECT t.id, t.created_at,
            u.id as user_id, u.name, u.email, u.phone, u.status as user_status,
            un.id as unit_id, un.unit_number, un.rent_amount,
            p.id as property_id, p.name as property_name,
            l.start_date, l.end_date, l.status as lease_status,
            DATEDIFF(l.end_date, CURDATE()) as days_until_expiry
        FROM tenants t
        JOIN users u ON t.user_id=u.id
        JOIN units un ON t.unit_id=un.id
        JOIN properties p ON un.property_id=p.id
        LEFT JOIN leases l ON t.lease_id=l.id
        WHERE p.landlord_id=?
        ORDER BY t.created_at DESC
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_tenant':
    $name     = trim($_POST['name'] ?? '');
    $email    = trim($_POST['email'] ?? '');
    $phone    = trim($_POST['phone'] ?? '');
    $unit_id  = (int)($_POST['unit_id'] ?? 0);
    $start    = $_POST['start_date'] ?? '';
    $end      = $_POST['end_date'] ?? '';
    $rent     = (float)($_POST['monthly_rent'] ?? 0);
    $deposit  = (float)($_POST['deposit_paid'] ?? 0);
    if (!$name||!$email||!$unit_id||!$start||!$end) { echo json_encode(['status'=>'error','message'=>'Missing required fields']); break; }
    // Verify unit belongs to this landlord
    $check = $pdo->prepare("SELECT u.id,u.rent_amount FROM units u JOIN properties p ON u.property_id=p.id WHERE u.id=? AND p.landlord_id=?");
    $check->execute([$unit_id,$landlord_id]);
    $unit = $check->fetch();
    if (!$unit) { echo json_encode(['status'=>'error','message'=>'Unit not found']); break; }
    // Check unit not already occupied
    $occ = $pdo->prepare("SELECT id FROM tenants WHERE unit_id=?");
    $occ->execute([$unit_id]);
    if ($occ->fetch()) { echo json_encode(['status'=>'error','message'=>'Unit is already occupied']); break; }
    // Check email not already a user
    $exists = $pdo->prepare("SELECT id FROM users WHERE email=?");
    $exists->execute([$email]);
    $tenant_user = $exists->fetch();
    if (!$tenant_user) {
        $temp_pass = password_hash('Tenant@' . rand(1000,9999), PASSWORD_DEFAULT);
        $ins = $pdo->prepare("INSERT INTO users (role,name,email,password_hash,phone) VALUES ('tenant',?,?,?,?)");
        $ins->execute([$name,$email,$temp_pass,$phone]);
        $tenant_user_id = $pdo->lastInsertId();
    } else {
        $tenant_user_id = $tenant_user['id'];
    }
    $monthly = $rent > 0 ? $rent : $unit['rent_amount'];
    // Create lease
    $lst = $pdo->prepare("INSERT INTO leases (unit_id,tenant_user_id,landlord_id,start_date,end_date,monthly_rent,deposit_paid,status) VALUES (?,?,?,?,?,?,?,'active')");
    $lst->execute([$unit_id,$tenant_user_id,$landlord_id,$start,$end,$monthly,$deposit]);
    $lease_id = $pdo->lastInsertId();
    // Create tenant record
    $tst = $pdo->prepare("INSERT INTO tenants (user_id,unit_id,lease_id) VALUES (?,?,?)");
    $tst->execute([$tenant_user_id,$unit_id,$lease_id]);
    $tenant_id = $pdo->lastInsertId();
    // Mark unit as occupied
    $pdo->prepare("UPDATE units SET status='occupied' WHERE id=?")->execute([$unit_id]);
    audit_log($pdo,$landlord_id,'add_tenant','tenant',$tenant_id,"Added tenant: $name to unit $unit_id");
    create_notification($pdo,$tenant_user_id,'lease',"Welcome to ApexAsset","Your lease has been created. Lease runs from $start to $end.",'../pages/tenant_dashboard.html');
    echo json_encode(['status'=>'success','message'=>'Tenant added successfully','tenant_id'=>$tenant_id]);
    break;

case 'remove_tenant':
    $tenant_id = (int)($_POST['tenant_id'] ?? 0);
    $stmt = $pdo->prepare("
        SELECT t.id, t.unit_id, t.lease_id FROM tenants t
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE t.id=? AND p.landlord_id=?
    ");
    $stmt->execute([$tenant_id,$landlord_id]);
    $t = $stmt->fetch();
    if (!$t) { echo json_encode(['status'=>'error','message'=>'Tenant not found']); break; }
    if ($t['lease_id']) {
        $pdo->prepare("UPDATE leases SET status='terminated' WHERE id=?")->execute([$t['lease_id']]);
    }
    $pdo->prepare("UPDATE units SET status='vacant' WHERE id=?")->execute([$t['unit_id']]);
    $pdo->prepare("DELETE FROM tenants WHERE id=?")->execute([$tenant_id]);
    audit_log($pdo,$landlord_id,'remove_tenant','tenant',$tenant_id,"Removed tenant from unit ".$t['unit_id']);
    echo json_encode(['status'=>'success','message'=>'Tenant removed']);
    break;

case 'get_available_units':
    $stmt = $pdo->prepare("
        SELECT u.id, u.unit_number, u.rent_amount, p.name as property_name
        FROM units u JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND u.status='vacant'
        ORDER BY p.name, u.unit_number
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

// ============================================================
// LEASES
// ============================================================
case 'get_leases':
    $stmt = $pdo->prepare("
        SELECT l.*, u.unit_number, p.name as property_name,
            usr.name as tenant_name, usr.email as tenant_email,
            DATEDIFF(l.end_date, CURDATE()) as days_remaining
        FROM leases l
        JOIN units u ON l.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        JOIN users usr ON l.tenant_user_id=usr.id
        WHERE l.landlord_id=?
        ORDER BY l.end_date ASC
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'get_expiring_leases':
    $days = (int)($_GET['days'] ?? 90);
    $stmt = $pdo->prepare("
        SELECT l.*, u.unit_number, p.name as property_name,
            usr.name as tenant_name, usr.email as tenant_email,
            DATEDIFF(l.end_date, CURDATE()) as days_remaining
        FROM leases l
        JOIN units u ON l.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        JOIN users usr ON l.tenant_user_id=usr.id
        WHERE l.landlord_id=? AND l.status='active'
        AND l.end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
        ORDER BY l.end_date ASC
    ");
    $stmt->execute([$landlord_id,$days]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;


// ============================================================
// PAYMENTS
// ============================================================
case 'get_payments':
    $stmt = $pdo->prepare("
        SELECT py.*, u.name as tenant_name, un.unit_number, p.name as property_name
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN users u ON t.user_id=u.id
        JOIN units un ON t.unit_id=un.id
        JOIN properties p ON un.property_id=p.id
        WHERE p.landlord_id=?
        ORDER BY py.created_at DESC
        LIMIT 200
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'get_tenant_payments':
    $tid = (int)($_GET['tenant_id'] ?? 0);
    // Verify this tenant belongs to the landlord
    $check = $pdo->prepare("
        SELECT t.id FROM tenants t
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE t.id=? AND p.landlord_id=?
    ");
    $check->execute([$tid, $landlord_id]);
    if (!$check->fetch()) {
        echo json_encode(['status'=>'error','message'=>'Unauthorized']);
        break;
    }
    $stmt = $pdo->prepare("
        SELECT * FROM payments WHERE tenant_id=? ORDER BY created_at DESC
    ");
    $stmt->execute([$tid]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'record_payment':
    $tenant_id  = (int)($_POST['tenant_id'] ?? 0);
    $amount     = (float)($_POST['amount'] ?? 0);
    $method     = $_POST['payment_method'] ?? 'cash';
    $type       = $_POST['payment_type'] ?? 'rent';
    $due_date   = $_POST['due_date'] ?? date('Y-m-d');
    $notes      = trim($_POST['notes'] ?? '');
    if ($amount<=0||$tenant_id<=0) { echo json_encode(['status'=>'error','message'=>'Invalid data']); break; }
    $check = $pdo->prepare("
        SELECT t.id,t.user_id,t.lease_id FROM tenants t
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE t.id=? AND p.landlord_id=?
    ");
    $check->execute([$tenant_id,$landlord_id]);
    $t = $check->fetch();
    if (!$t) { echo json_encode(['status'=>'error','message'=>'Tenant not found']); break; }
    $stmt = $pdo->prepare("INSERT INTO payments (tenant_id,lease_id,amount,payment_type,status,due_date,paid_date,payment_method,notes) VALUES (?,?,?,?,'paid',?,CURDATE(),?,?)");
    $stmt->execute([$tenant_id,$t['lease_id'],$amount,$type,$due_date,$method,$notes]);
    $pay_id = $pdo->lastInsertId();
    create_notification($pdo,$t['user_id'],'payment','Payment Recorded',"A payment of $$amount has been recorded for your account.");
    audit_log($pdo,$landlord_id,'record_payment','payment',$pay_id,"Recorded payment of $$amount for tenant $tenant_id");
    echo json_encode(['status'=>'success','message'=>'Payment recorded','id'=>$pay_id]);
    break;

// ============================================================
// MAINTENANCE
// ============================================================
case 'get_maintenance':
    $stmt = $pdo->prepare("
        SELECT m.*, u.unit_number, p.name as property_name,
            usr.name as tenant_name,
            sv.name as assigned_name
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        LEFT JOIN tenants t ON m.tenant_id=t.id
        LEFT JOIN users usr ON t.user_id=usr.id
        LEFT JOIN users sv ON m.assigned_to=sv.id
        WHERE p.landlord_id=?
        ORDER BY FIELD(m.priority,'urgent','high','medium','low'), m.created_at DESC
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_maintenance':
    $unit_id  = (int)($_POST['unit_id'] ?? 0);
    $title    = trim($_POST['title'] ?? '');
    $issue    = trim($_POST['issue'] ?? '');
    $priority = $_POST['priority'] ?? 'medium';
    $category = $_POST['category'] ?? 'other';
    $est_cost = (float)($_POST['estimated_cost'] ?? 0);
    $check = $pdo->prepare("SELECT u.id FROM units u JOIN properties p ON u.property_id=p.id WHERE u.id=? AND p.landlord_id=?");
    $check->execute([$unit_id,$landlord_id]);
    if (!$check->fetch()||!$title||!$issue) { echo json_encode(['status'=>'error','message'=>'Invalid data']); break; }
    $stmt = $pdo->prepare("INSERT INTO maintenance_requests (unit_id,title,issue,priority,category,estimated_cost,status) VALUES (?,?,?,?,?,?,'pending')");
    $stmt->execute([$unit_id,$title,$issue,$priority,$category,$est_cost]);
    $mid = $pdo->lastInsertId();
    echo json_encode(['status'=>'success','message'=>'Work order created','id'=>$mid]);
    break;

case 'assign_maintenance':
    $task_id    = (int)($_POST['task_id'] ?? 0);
    $service_id = (int)($_POST['service_id'] ?? 0);
    $check = $pdo->prepare("
        SELECT m.id FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE m.id=? AND p.landlord_id=?
    ");
    $check->execute([$task_id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Unauthorized']); break; }
    $stmt = $pdo->prepare("UPDATE maintenance_requests SET status='approved',assigned_to=? WHERE id=?");
    $stmt->execute([$service_id,$task_id]);
    $sv = $pdo->prepare("SELECT name FROM users WHERE id=?"); $sv->execute([$service_id]);
    $sv_name = $sv->fetch()['name'] ?? '';
    create_notification($pdo,$service_id,'maintenance','New Work Order Assigned',"A maintenance work order has been assigned to you.",'../pages/service_dashboard.html');
    audit_log($pdo,$landlord_id,'assign_maintenance','maintenance',$task_id,"Assigned task $task_id to $sv_name");
    echo json_encode(['status'=>'success','message'=>'Task assigned to '.$sv_name]);
    break;

case 'update_maintenance_status':
    $task_id = (int)($_POST['task_id'] ?? 0);
    $status  = $_POST['status'] ?? '';
    $cost    = (float)($_POST['actual_cost'] ?? 0);
    $valid   = ['pending','approved','in_progress','completed','rejected'];
    if (!in_array($status,$valid)) { echo json_encode(['status'=>'error','message'=>'Invalid status']); break; }
    $check = $pdo->prepare("SELECT m.id FROM maintenance_requests m JOIN units u ON m.unit_id=u.id JOIN properties p ON u.property_id=p.id WHERE m.id=? AND p.landlord_id=?");
    $check->execute([$task_id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Not found']); break; }
    $resolved = ($status==='completed') ? 'NOW()' : 'NULL';
    if ($status === 'completed') {
        $stmt = $pdo->prepare("UPDATE maintenance_requests SET status=?,actual_cost=?,resolved_at=NOW() WHERE id=?");
    } else {
        $stmt = $pdo->prepare("UPDATE maintenance_requests SET status=?,actual_cost=?,resolved_at=NULL WHERE id=?");
    }
    $stmt->execute([$status,$cost,$task_id]);
    echo json_encode(['status'=>'success','message'=>'Status updated']);
    break;

case 'get_service_providers':
    $stmt = $pdo->prepare("SELECT id,name,email,phone FROM users WHERE role='service' AND status='active' ORDER BY name");
    $stmt->execute();
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;


// ============================================================
// VEHICLES CRUD
// ============================================================
case 'get_vehicles':
    $stmt = $pdo->prepare("SELECT v.*, u.name as driver_name FROM vehicles v LEFT JOIN users u ON v.assigned_to=u.id WHERE v.landlord_id=? ORDER BY v.created_at DESC");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_vehicle':
    $make   = trim($_POST['make'] ?? '');
    $model  = trim($_POST['model'] ?? '');
    $year   = (int)($_POST['year'] ?? 0);
    $plate  = trim($_POST['plate_number'] ?? '');
    $type   = $_POST['vehicle_type'] ?? 'sedan';
    $color  = trim($_POST['color'] ?? '');
    $vin    = trim($_POST['vin'] ?? '');
    $value  = (float)($_POST['value_estimate'] ?? 0);
    $mileage= (int)($_POST['mileage'] ?? 0);
    $ins_exp= $_POST['insurance_expiry'] ?? null;
    $notes  = trim($_POST['notes'] ?? '');
    if (!$make||!$model) { echo json_encode(['status'=>'error','message'=>'Make and model required']); break; }
    $stmt = $pdo->prepare("INSERT INTO vehicles (landlord_id,make,model,year,plate_number,vehicle_type,color,vin,value_estimate,mileage,insurance_expiry,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
    $stmt->execute([$landlord_id,$make,$model,$year,$plate,$type,$color,$vin,$value,$mileage,$ins_exp,$notes]);
    $vid = $pdo->lastInsertId();
    audit_log($pdo,$landlord_id,'add_vehicle','vehicle',$vid,"Added vehicle: $year $make $model");
    echo json_encode(['status'=>'success','message'=>'Vehicle added','id'=>$vid]);
    break;

case 'update_vehicle':
    $id     = (int)($_POST['id'] ?? 0);
    $make   = trim($_POST['make'] ?? '');
    $model  = trim($_POST['model'] ?? '');
    $year   = (int)($_POST['year'] ?? 0);
    $plate  = trim($_POST['plate_number'] ?? '');
    $type   = $_POST['vehicle_type'] ?? 'sedan';
    $color  = trim($_POST['color'] ?? '');
    $value  = (float)($_POST['value_estimate'] ?? 0);
    $mileage= (int)($_POST['mileage'] ?? 0);
    $status = $_POST['status'] ?? 'active';
    $notes  = trim($_POST['notes'] ?? '');
    $check  = $pdo->prepare("SELECT id FROM vehicles WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Not found']); break; }
    $stmt = $pdo->prepare("UPDATE vehicles SET make=?,model=?,year=?,plate_number=?,vehicle_type=?,color=?,value_estimate=?,mileage=?,status=?,notes=? WHERE id=?");
    $stmt->execute([$make,$model,$year,$plate,$type,$color,$value,$mileage,$status,$notes,$id]);
    echo json_encode(['status'=>'success','message'=>'Vehicle updated']);
    break;

case 'delete_vehicle':
    $id = (int)($_POST['id'] ?? 0);
    $check = $pdo->prepare("SELECT id FROM vehicles WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Not found']); break; }
    $pdo->prepare("DELETE FROM vehicles WHERE id=?")->execute([$id]);
    echo json_encode(['status'=>'success','message'=>'Vehicle deleted']);
    break;

// ============================================================
// EQUIPMENT CRUD
// ============================================================
case 'get_equipment':
    $stmt = $pdo->prepare("SELECT e.*, p.name as property_name FROM equipment e LEFT JOIN properties p ON e.assigned_property=p.id WHERE e.landlord_id=? ORDER BY e.created_at DESC");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

case 'add_equipment':
    $name    = trim($_POST['name'] ?? '');
    $cat     = $_POST['category'] ?? 'other';
    $serial  = trim($_POST['serial_number'] ?? '');
    $model   = trim($_POST['model'] ?? '');
    $mfr     = trim($_POST['manufacturer'] ?? '');
    $pdate   = $_POST['purchase_date'] ?? null;
    $value   = (float)($_POST['value_estimate'] ?? 0);
    $cond    = $_POST['condition'] ?? 'good';
    $prop_id = (int)($_POST['assigned_property'] ?? 0) ?: null;
    $warr    = $_POST['warranty_expiry'] ?? null;
    $notes   = trim($_POST['notes'] ?? '');
    if (!$name) { echo json_encode(['status'=>'error','message'=>'Name is required']); break; }
    $stmt = $pdo->prepare("INSERT INTO equipment (landlord_id,name,category,serial_number,model,manufacturer,purchase_date,value_estimate,`condition`,assigned_property,warranty_expiry,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
    $stmt->execute([$landlord_id,$name,$cat,$serial,$model,$mfr,$pdate,$value,$cond,$prop_id,$warr,$notes]);
    $eid = $pdo->lastInsertId();
    audit_log($pdo,$landlord_id,'add_equipment','equipment',$eid,"Added equipment: $name");
    echo json_encode(['status'=>'success','message'=>'Equipment added','id'=>$eid]);
    break;

case 'update_equipment':
    $id     = (int)($_POST['id'] ?? 0);
    $name   = trim($_POST['name'] ?? '');
    $cat    = $_POST['category'] ?? 'other';
    $value  = (float)($_POST['value_estimate'] ?? 0);
    $cond   = $_POST['condition'] ?? 'good';
    $status = $_POST['status'] ?? 'active';
    $notes  = trim($_POST['notes'] ?? '');
    $check  = $pdo->prepare("SELECT id FROM equipment WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Not found']); break; }
    $stmt = $pdo->prepare("UPDATE equipment SET name=?,category=?,value_estimate=?,`condition`=?,status=?,notes=? WHERE id=?");
    $stmt->execute([$name,$cat,$value,$cond,$status,$notes,$id]);
    echo json_encode(['status'=>'success','message'=>'Equipment updated']);
    break;

case 'delete_equipment':
    $id = (int)($_POST['id'] ?? 0);
    $check = $pdo->prepare("SELECT id FROM equipment WHERE id=? AND landlord_id=?");
    $check->execute([$id,$landlord_id]);
    if (!$check->fetch()) { echo json_encode(['status'=>'error','message'=>'Not found']); break; }
    $pdo->prepare("DELETE FROM equipment WHERE id=?")->execute([$id]);
    echo json_encode(['status'=>'success','message'=>'Equipment deleted']);
    break;


// ============================================================
// FINANCIALS (Real data from DB)
// ============================================================
case 'get_financials':
    $year = (int)($_GET['year'] ?? date('Y'));
    // Monthly revenue per month
    $stmt = $pdo->prepare("
        SELECT MONTH(py.paid_date) as month, COALESCE(SUM(py.amount),0) as revenue
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND py.status='paid' AND YEAR(py.paid_date)=?
        GROUP BY MONTH(py.paid_date)
    ");
    $stmt->execute([$landlord_id,$year]);
    $rows = $stmt->fetchAll();
    $monthly = array_fill(1,12,0);
    foreach ($rows as $r) $monthly[(int)$r['month']] = (float)$r['revenue'];

    // Monthly maintenance costs
    $stmt2 = $pdo->prepare("
        SELECT MONTH(m.resolved_at) as month, COALESCE(SUM(m.actual_cost),0) as cost
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND m.status='completed' AND YEAR(m.resolved_at)=?
        GROUP BY MONTH(m.resolved_at)
    ");
    $stmt2->execute([$landlord_id,$year]);
    $rows2 = $stmt2->fetchAll();
    $monthly_costs = array_fill(1,12,0);
    foreach ($rows2 as $r) $monthly_costs[(int)$r['month']] = (float)$r['cost'];

    // Totals
    $total_revenue = array_sum($monthly);
    $total_costs   = array_sum($monthly_costs);
    $noi           = $total_revenue - $total_costs;

    // Overdue payments
    $stmt3 = $pdo->prepare("
        SELECT COUNT(*) as cnt, COALESCE(SUM(py.amount),0) as total
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND py.status IN ('pending','overdue') AND py.due_date < CURDATE()
    ");
    $stmt3->execute([$landlord_id]);
    $overdue = $stmt3->fetch();

    // Recent transactions
    $stmt4 = $pdo->prepare("
        SELECT py.id, py.amount, py.payment_type, py.status, py.paid_date, py.payment_method,
            u.name as tenant_name, un.unit_number, p.name as property_name
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN users u ON t.user_id=u.id
        JOIN units un ON t.unit_id=un.id
        JOIN properties p ON un.property_id=p.id
        WHERE p.landlord_id=?
        ORDER BY py.created_at DESC LIMIT 20
    ");
    $stmt4->execute([$landlord_id]);

    echo json_encode(['status'=>'success','data'=>[
        'year'           => $year,
        'monthly_revenue'=> array_values($monthly),
        'monthly_costs'  => array_values($monthly_costs),
        'total_revenue'  => $total_revenue,
        'total_costs'    => $total_costs,
        'noi'            => $noi,
        'overdue_count'  => (int)$overdue['cnt'],
        'overdue_amount' => (float)$overdue['total'],
        'transactions'   => $stmt4->fetchAll(),
    ]]);
    break;

// ============================================================
// ANALYTICS (Real data from DB)
// ============================================================
case 'get_analytics':
    // Occupancy by property
    $stmt = $pdo->prepare("
        SELECT p.name, COUNT(u.id) as total_units,
            SUM(CASE WHEN u.status='occupied' THEN 1 ELSE 0 END) as occupied
        FROM properties p
        LEFT JOIN units u ON u.property_id=p.id
        WHERE p.landlord_id=?
        GROUP BY p.id ORDER BY p.name
    ");
    $stmt->execute([$landlord_id]);
    $occ_data = $stmt->fetchAll();

    // Revenue last 6 months
    $stmt2 = $pdo->prepare("
        SELECT DATE_FORMAT(py.paid_date,'%Y-%m') as month, SUM(py.amount) as revenue
        FROM payments py
        JOIN tenants t ON py.tenant_id=t.id
        JOIN units u ON t.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=? AND py.status='paid'
        AND py.paid_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(py.paid_date,'%Y-%m') ORDER BY month
    ");
    $stmt2->execute([$landlord_id]);

    // Maintenance by category
    $stmt3 = $pdo->prepare("
        SELECT m.category, COUNT(*) as count
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=?
        GROUP BY m.category ORDER BY count DESC
    ");
    $stmt3->execute([$landlord_id]);

    // Maintenance by status
    $stmt4 = $pdo->prepare("
        SELECT m.status, COUNT(*) as count
        FROM maintenance_requests m
        JOIN units u ON m.unit_id=u.id
        JOIN properties p ON u.property_id=p.id
        WHERE p.landlord_id=?
        GROUP BY m.status
    ");
    $stmt4->execute([$landlord_id]);

    // Top performing properties (by revenue)
    $stmt5 = $pdo->prepare("
        SELECT p.name, COALESCE(SUM(py.amount),0) as revenue,
            COUNT(DISTINCT u.id) as units
        FROM properties p
        LEFT JOIN units u ON u.property_id=p.id
        LEFT JOIN tenants t ON t.unit_id=u.id
        LEFT JOIN payments py ON py.tenant_id=t.id AND py.status='paid' AND YEAR(py.paid_date)=YEAR(CURDATE())
        WHERE p.landlord_id=?
        GROUP BY p.id ORDER BY revenue DESC LIMIT 5
    ");
    $stmt5->execute([$landlord_id]);

    echo json_encode(['status'=>'success','data'=>[
        'occupancy_by_property' => $occ_data,
        'revenue_trend'         => $stmt2->fetchAll(),
        'maintenance_by_category'=> $stmt3->fetchAll(),
        'maintenance_by_status' => $stmt4->fetchAll(),
        'top_properties'        => $stmt5->fetchAll(),
    ]]);
    break;

// ============================================================
// NOTIFICATIONS
// ============================================================
case 'get_notifications':
    $stmt = $pdo->prepare("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30");
    $stmt->execute([$landlord_id]);
    $notifs = $stmt->fetchAll();
    $unread = array_filter($notifs, fn($n) => !$n['is_read']);
    echo json_encode(['status'=>'success','data'=>$notifs,'unread_count'=>count($unread)]);
    break;

case 'mark_notifications_read':
    $pdo->prepare("UPDATE notifications SET is_read=1 WHERE user_id=?")->execute([$landlord_id]);
    echo json_encode(['status'=>'success','message'=>'Marked all as read']);
    break;

// ============================================================
// SETTINGS
// ============================================================
case 'update_profile':
    $name  = trim($_POST['name'] ?? '');
    $phone = trim($_POST['phone'] ?? '');
    $email = trim($_POST['email'] ?? '');
    if (!$name||!$email) { echo json_encode(['status'=>'error','message'=>'Name and email required']); break; }
    $check = $pdo->prepare("SELECT id FROM users WHERE email=? AND id!=?");
    $check->execute([$email,$landlord_id]);
    if ($check->fetch()) { echo json_encode(['status'=>'error','message'=>'Email already in use']); break; }
    $stmt = $pdo->prepare("UPDATE users SET name=?,email=?,phone=? WHERE id=?");
    $stmt->execute([$name,$email,$phone,$landlord_id]);
    $_SESSION['name'] = $name;
    echo json_encode(['status'=>'success','message'=>'Profile updated']);
    break;

case 'change_password':
    $current = $_POST['current_password'] ?? '';
    $new_pw  = $_POST['new_password'] ?? '';
    $confirm = $_POST['confirm_password'] ?? '';
    if ($new_pw !== $confirm) { echo json_encode(['status'=>'error','message'=>'Passwords do not match']); break; }
    if (strlen($new_pw) < 8) { echo json_encode(['status'=>'error','message'=>'Password must be at least 8 characters']); break; }
    $stmt = $pdo->prepare("SELECT password_hash FROM users WHERE id=?");
    $stmt->execute([$landlord_id]);
    $user = $stmt->fetch();
    if (!password_verify($current, $user['password_hash'])) { echo json_encode(['status'=>'error','message'=>'Current password is incorrect']); break; }
    $hash = password_hash($new_pw, PASSWORD_DEFAULT);
    $pdo->prepare("UPDATE users SET password_hash=? WHERE id=?")->execute([$hash,$landlord_id]);
    audit_log($pdo,$landlord_id,'change_password','user',$landlord_id,'Password changed');
    echo json_encode(['status'=>'success','message'=>'Password changed successfully']);
    break;

// ============================================================
// REPORTS — CSV export data
// ============================================================
case 'get_report_data':
    $type = $_GET['type'] ?? 'financial';
    if ($type === 'financial') {
        $stmt = $pdo->prepare("
            SELECT py.id, u.name as tenant, un.unit_number, p.name as property,
                py.amount, py.payment_type, py.status, py.paid_date, py.payment_method
            FROM payments py
            JOIN tenants t ON py.tenant_id=t.id
            JOIN users u ON t.user_id=u.id
            JOIN units un ON t.unit_id=un.id
            JOIN properties p ON un.property_id=p.id
            WHERE p.landlord_id=? ORDER BY py.paid_date DESC
        ");
        $stmt->execute([$landlord_id]);
    } elseif ($type === 'tenants') {
        $stmt = $pdo->prepare("
            SELECT u.name, u.email, u.phone, un.unit_number,
                p.name as property, l.start_date, l.end_date, l.monthly_rent, l.status as lease_status
            FROM tenants t JOIN users u ON t.user_id=u.id
            JOIN units un ON t.unit_id=un.id
            JOIN properties p ON un.property_id=p.id
            LEFT JOIN leases l ON t.lease_id=l.id
            WHERE p.landlord_id=?
        ");
        $stmt->execute([$landlord_id]);
    } elseif ($type === 'maintenance') {
        $stmt = $pdo->prepare("
            SELECT m.id, m.title, m.priority, m.category, m.status,
                un.unit_number, p.name as property,
                m.estimated_cost, m.actual_cost, m.created_at, m.resolved_at
            FROM maintenance_requests m
            JOIN units un ON m.unit_id=un.id
            JOIN properties p ON un.property_id=p.id
            WHERE p.landlord_id=? ORDER BY m.created_at DESC
        ");
        $stmt->execute([$landlord_id]);
    } else {
        $stmt = $pdo->prepare("SELECT * FROM properties WHERE landlord_id=?");
        $stmt->execute([$landlord_id]);
    }
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll(),'type'=>$type]);
    break;

// ============================================================
// ACTIVITY LOG
// ============================================================
case 'get_activity':
    $stmt = $pdo->prepare("
        SELECT al.*, u.name as user_name FROM audit_log al
        LEFT JOIN users u ON al.user_id=u.id
        WHERE al.user_id=?
        ORDER BY al.created_at DESC LIMIT 50
    ");
    $stmt->execute([$landlord_id]);
    echo json_encode(['status'=>'success','data'=>$stmt->fetchAll()]);
    break;

default:
    echo json_encode(['status'=>'error','message'=>'Invalid action: '.$action]);
}
