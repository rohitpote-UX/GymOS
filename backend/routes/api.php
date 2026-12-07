<?php

use App\Http\Controllers\Api\ActionCenterController;
use App\Http\Controllers\Api\Admin\AdminExerciseLibraryController;
use App\Http\Controllers\Api\Admin\GymController as AdminGymController;
use App\Http\Controllers\Api\Admin\PlanController as AdminPlanController;
use App\Http\Controllers\Api\AiAdvisorController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\BranchController;
use App\Http\Controllers\Api\BrandingController;
use App\Http\Controllers\Api\CashClosingController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DietPlanController;
use App\Http\Controllers\Api\ExerciseController;
use App\Http\Controllers\Api\FitnessToolsController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\GlobalSearchController;
use App\Http\Controllers\Api\GymExerciseLibraryController;
use App\Http\Controllers\Api\GymQrCodeController;
use App\Http\Controllers\Api\InventoryController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\LeadController;
use App\Http\Controllers\Api\PublicEnquiryController;
use App\Http\Controllers\Api\MemberAccessController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\MemberImportController;
use App\Http\Controllers\Api\MemberMembershipController;
use App\Http\Controllers\Api\MemberPortalController;
use App\Http\Controllers\Api\MembershipPlanController;
use App\Http\Controllers\Api\OnlinePaymentSettingsController;
use App\Http\Controllers\Api\OwnerDashboardController;
use App\Http\Controllers\Api\TodayController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\PendingPaymentController;
use App\Http\Controllers\Api\ReceiptController;
use App\Http\Controllers\Api\ReminderController;
use App\Http\Controllers\Api\PosController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ProfitabilityController;
use App\Http\Controllers\Api\PurchaseInvoiceController;
use App\Http\Controllers\Api\RazorpayWebhookController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SelfCheckInController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StaffAttendanceController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SupplierController;
use App\Http\Controllers\Api\SupportTicketController;
use App\Http\Controllers\Api\TrainerController;
use App\Http\Controllers\Api\TrainerPortalController;
use App\Http\Controllers\Api\VisitorPassController;
use App\Http\Controllers\Api\WhatsAppController;
use App\Http\Controllers\Api\WorkoutPlanController;
use Illuminate\Support\Facades\Route;

// -------------------------------------------------------------
// 1. PUBLIC ROUTES
// -------------------------------------------------------------
Route::post('/register', [AuthController::class, 'registerGym'])->middleware('throttle:15,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
Route::get('/member-access/{token}', [MemberAccessController::class, 'showToken'])->middleware('throttle:20,1');
Route::post('/member-access/{token}', [MemberAccessController::class, 'consumeToken'])->middleware('throttle:20,1');
Route::post('/member-login', [MemberAccessController::class, 'memberLogin'])->middleware('throttle:10,1');
Route::post('/billing/webhook', [RazorpayWebhookController::class, 'platform'])->middleware('throttle:120,1');
Route::match(['get', 'post'], '/whatsapp/webhook', [WhatsAppController::class, 'webhook']);

// Public branding & PWA manifest endpoints
Route::get('/receipts/{payment}', [ReceiptController::class, 'show'])
    ->name('receipts.show')
    ->middleware('throttle:60,1');

Route::get('/branding', [BrandingController::class, 'platform']);
Route::get('/manifest.webmanifest', [BrandingController::class, 'platformManifest']);
Route::get('/gyms/{slug}/branding', [BrandingController::class, 'gym']);
Route::get('/gyms/{slug}/manifest.webmanifest', [BrandingController::class, 'gymManifest']);
Route::get('/gyms/{slug}/icons/{kind}.png', [BrandingController::class, 'icon']);

// Member & Visitor Self Check-in via Branch QR Poster / Public URL (Public / Rate-limited)
Route::prefix('self-check-in')->group(function () {
    Route::get('/resolve/{gymSlug}/{branchCode}', [SelfCheckInController::class, 'resolveBySlug'])->middleware('throttle:60,1,checkin_resolve');
    Route::get('/info/{token}', [SelfCheckInController::class, 'info'])->middleware('throttle:60,1,checkin_info');
    Route::post('/verify-member', [SelfCheckInController::class, 'verifyMember'])->middleware('throttle:10,1,checkin_verify');
    Route::post('/confirm', [SelfCheckInController::class, 'confirm'])->middleware('throttle:10,1,checkin_confirm');
    Route::post('/visitor-order', [SelfCheckInController::class, 'visitorOrder'])->middleware('throttle:20,1,checkin_visitor_order');
    Route::post('/visitor-verify-payment', [SelfCheckInController::class, 'visitorVerifyPayment'])->middleware('throttle:20,1,checkin_visitor_verify');
});

// Public enquiry form from the gym's QR poster / shared link (rate-limited like self check-in)
Route::prefix('enquiry')->group(function () {
    Route::get('/{gymSlug}/{branchCode}', [PublicEnquiryController::class, 'info'])->middleware('throttle:60,1,enquiry_info');
    Route::post('/{gymSlug}/{branchCode}', [PublicEnquiryController::class, 'submit'])->middleware('throttle:5,1,enquiry_submit');
});

// Razorpay Webhooks (Public)
Route::prefix('webhooks/razorpay')->middleware('throttle:120,1')->group(function () {
    Route::post('/platform', [RazorpayWebhookController::class, 'platform']);
    Route::post('/gym/{gymSlug}', [RazorpayWebhookController::class, 'gym']);
    Route::post('/visitor-pass', [RazorpayWebhookController::class, 'visitorPass']);
});

// -------------------------------------------------------------
// 2. AUTHENTICATED COMMON ROUTES
// -------------------------------------------------------------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::put('/me/password', [AuthController::class, 'changePassword']);
    Route::put('/me/language', [AuthController::class, 'updateLanguage']);
});

// -------------------------------------------------------------
// 3. SUPER ADMIN PLATFORM MANAGEMENT
// -------------------------------------------------------------
Route::middleware(['auth:sanctum', 'super.admin'])->prefix('admin')->group(function () {
    Route::get('/overview', [AdminGymController::class, 'overview']);
    Route::get('/gyms', [AdminGymController::class, 'index']);
    Route::post('/gyms', [AdminGymController::class, 'store']);
    Route::get('/check-slug', [AdminGymController::class, 'checkSlug']);
    Route::get('/payments', [AdminGymController::class, 'payments']);
    Route::get('/gyms/{id}', [AdminGymController::class, 'show']);
    Route::put('/gyms/{id}', [AdminGymController::class, 'update']);
    Route::put('/gyms/{id}/modules', [AdminGymController::class, 'updateModules']);
    Route::post('/gyms/{id}/suspend', [AdminGymController::class, 'suspend']);
    Route::post('/gyms/{id}/activate', [AdminGymController::class, 'activate']);
    Route::post('/gyms/{id}/extend-subscription', [AdminGymController::class, 'extendSubscription']);
    Route::post('/gyms/{id}/reset-owner-password', [AdminGymController::class, 'resetOwnerPassword']);
    Route::post('/gyms/{id}/impersonate', [AdminGymController::class, 'impersonate']);
    Route::get('/audit', [AdminGymController::class, 'auditLog']);

    // Platform Support Tickets
    Route::get('/support-tickets', [AdminGymController::class, 'supportTickets']);
    Route::post('/support-tickets/{id}/reply', [AdminGymController::class, 'replySupportTicket']);
    Route::put('/support-tickets/{id}/status', [AdminGymController::class, 'updateTicketStatus']);

    Route::apiResource('plans', AdminPlanController::class);

    // Centralized Exercise Video Library (Platform Super Admin)
    Route::prefix('exercise-library')->group(function () {
        Route::get('/overview', [AdminExerciseLibraryController::class, 'overview']);
        Route::get('/categories', [AdminExerciseLibraryController::class, 'categories']);
        Route::post('/categories', [AdminExerciseLibraryController::class, 'storeCategory']);
        Route::put('/categories/{id}', [AdminExerciseLibraryController::class, 'updateCategory']);
        Route::delete('/categories/{id}', [AdminExerciseLibraryController::class, 'deleteCategory']);

        Route::get('/exercises', [AdminExerciseLibraryController::class, 'exercises']);
        Route::post('/exercises', [AdminExerciseLibraryController::class, 'storeExercise']);
        Route::put('/exercises/{id}', [AdminExerciseLibraryController::class, 'updateExercise']);
        Route::post('/exercises/bulk-import', [AdminExerciseLibraryController::class, 'bulkImport']);

        Route::get('/videos', [AdminExerciseLibraryController::class, 'videos']);
        Route::post('/videos', [AdminExerciseLibraryController::class, 'storeVideo']);
        Route::put('/videos/{id}', [AdminExerciseLibraryController::class, 'updateVideo']);
        Route::delete('/videos/{id}', [AdminExerciseLibraryController::class, 'deleteVideo']);
        Route::post('/videos/{id}/health-check', [AdminExerciseLibraryController::class, 'checkHealth']);
        Route::post('/videos/batch-health-check', [AdminExerciseLibraryController::class, 'batchHealthCheck']);
        Route::put('/videos/{id}/approve', [AdminExerciseLibraryController::class, 'approveVideo']);

        Route::get('/providers', [AdminExerciseLibraryController::class, 'providers']);
        Route::put('/providers/{id}', [AdminExerciseLibraryController::class, 'updateProvider']);
    });
});

// -------------------------------------------------------------
// 4. TENANT GYM BUSINESS OS ROUTES (Scoped to CurrentGym & CurrentBranch)
// -------------------------------------------------------------
Route::middleware(['auth:sanctum', 'gym', 'branch'])->group(function () {
    // Membership plans index (shared by Member Portal and staff screens)
    Route::get('/membership-plans', [MembershipPlanController::class, 'index'])->name('membership-plans.index');

    // Member Experience Portal (Core)
    Route::get('/member-portal/bootstrap', [MemberPortalController::class, 'bootstrap']);
    Route::post('/member-portal/consent', [MemberPortalController::class, 'consent']);
    Route::post('/member-portal/invite-friend', [MemberPortalController::class, 'inviteFriend']);
    Route::post('/member-portal/data-request', [MemberPortalController::class, 'dataRequest']);
    Route::get('/member-portal/profile', [MemberPortalController::class, 'profile']);
    Route::get('/member-portal/pass', [MemberPortalController::class, 'pass']);
    Route::get('/member-portal/exercise-library', [MemberPortalController::class, 'exerciseLibrary']);
    Route::get('/member-portal/attendance', [MemberPortalController::class, 'attendance']);
    Route::get('/member-portal/payments', [MemberPortalController::class, 'payments']);
    Route::post('/member-portal/invoices/{id}/create-order', [MemberPortalController::class, 'createDuePaymentOrder']);
    Route::post('/member-portal/invoices/{id}/verify-payment', [MemberPortalController::class, 'verifyDuePayment']);
    Route::get('/member-portal/workouts', [MemberPortalController::class, 'workouts']);
    Route::get('/member-portal/fitness-today', [MemberPortalController::class, 'fitnessToday']);
    Route::post('/member-portal/water-log', [MemberPortalController::class, 'logWater']);
    Route::get('/member-portal/goals', [MemberPortalController::class, 'goals']);
    Route::post('/member-portal/goals', [MemberPortalController::class, 'storeGoal']);
    Route::get('/member-portal/summary-30-days', [MemberPortalController::class, 'summary30Days']);
    Route::post('/member-portal/workout-session/log-set', [MemberPortalController::class, 'logWorkoutSet']);
    Route::post('/member-portal/workout-session/complete', [MemberPortalController::class, 'completeWorkoutSession']);
    Route::post('/member-portal/meal-log/toggle', [MemberPortalController::class, 'toggleMealLog']);
    Route::get('/member-portal/my-progress', [MemberPortalController::class, 'myProgress']);
    Route::post('/member-portal/record-progress', [MemberPortalController::class, 'recordProgress']);
    Route::get('/member-portal/pt-sessions', [MemberPortalController::class, 'ptSessions']);
    Route::get('/member-portal/progress', [MemberPortalController::class, 'progress']);
    Route::post('/member-portal/renew-request', [MemberPortalController::class, 'renewRequest']);
    Route::put('/member-portal/profile', [MemberPortalController::class, 'updateProfile']);

    // Support Desk (Core - member ticket scoping enforced in controller)
    Route::apiResource('support-tickets', SupportTicketController::class);
    Route::post('/support-tickets/{id}/messages', [SupportTicketController::class, 'addMessage']);
    Route::put('/support-tickets/{id}/status', [SupportTicketController::class, 'updateStatus'])
        ->middleware('permission:support.manage');

    // Staff-only Gym Business OS Routes
    Route::middleware('staff')->group(function () {
        // Executive Dashboard & Overview (Core)
        Route::get('/today', TodayController::class);
        Route::get('/today/business', [TodayController::class, 'business'])
            ->withoutMiddleware('branch')
            ->middleware('permission:dashboard.owner');
        Route::get('/dashboard', DashboardController::class);
        Route::get('/owner-dashboard', OwnerDashboardController::class)->middleware('permission:dashboard.owner');
        Route::get('/action-center', [ActionCenterController::class, 'index']);
        Route::middleware('permission:actions.manage')->group(function () {
            Route::post('/action-center', [ActionCenterController::class, 'store']);
            Route::post('/action-center/{id}/assign', [ActionCenterController::class, 'assign']);
            Route::post('/action-center/{id}/resolve', [ActionCenterController::class, 'resolve']);
            Route::post('/action-center/{id}/outcome', [ActionCenterController::class, 'quickOutcome']);
        });

        // Global Search API (per-section filtering enforced in controller)
        Route::get('/search', [GlobalSearchController::class, 'search']);

        // User & Staff Management (Core)
        Route::apiResource('staff', StaffController::class)
            ->only(['index'])
            ->middleware('permission:staff.view|leads.manage');
        Route::apiResource('staff', StaffController::class)
            ->only(['store', 'show', 'update', 'destroy'])
            ->middleware('permission:staff.manage');

        // Module 1: Member Management (Core)
        Route::get('/members/counts', [MemberController::class, 'counts'])
            ->middleware('permission:members.view');
        Route::apiResource('members', MemberController::class)
            ->only(['index', 'show'])
            ->middleware('permission:members.view');
        Route::get('/members/{id}/qr-code', [MemberController::class, 'qrCode'])
            ->middleware('permission:members.view');
        Route::apiResource('members', MemberController::class)
            ->only(['store', 'update', 'destroy'])
            ->middleware('permission:members.manage');
        Route::post('/members/{id}/photo', [MemberController::class, 'updatePhoto'])
            ->middleware('permission:members.manage');
        // Register import (owner/manager checked in controller)
        Route::middleware('permission:members.manage')->group(function () {
            Route::get('/member-imports', [MemberImportController::class, 'index']);
            Route::post('/member-imports/preview', [MemberImportController::class, 'preview']);
            Route::post('/member-imports', [MemberImportController::class, 'store']);
            Route::post('/member-imports/sample', [MemberImportController::class, 'sample']);
            Route::post('/member-imports/{id}/undo', [MemberImportController::class, 'undo'])->whereNumber('id');
        });
        Route::post('/members/{id}/app-access', [MemberAccessController::class, 'sendAccess'])
            ->middleware('permission:members.manage');
        Route::put('/members/{id}/do-not-message', [ReminderController::class, 'updateDoNotMessage'])
            ->middleware('permission:members.manage');

        // Module 2: Membership Plans & Subscriptions Lifecycle (Core)
        Route::apiResource('membership-plans', MembershipPlanController::class)
            ->only(['show'])
            ->middleware('permission:plans.view');
        Route::apiResource('membership-plans', MembershipPlanController::class)
            ->only(['store', 'update', 'destroy'])
            ->middleware('permission:plans.manage');

        Route::middleware('permission:payments.record')->group(function () {
            Route::post('/member-memberships/renew', [MemberMembershipController::class, 'renew']);
            Route::post('/memberships/renew', [MemberMembershipController::class, 'renew']);
        });

        Route::middleware('permission:members.freeze')->group(function () {
            Route::post('/member-memberships/{id}/freeze', [MemberMembershipController::class, 'freeze']);
            Route::post('/member-memberships/{id}/unfreeze', [MemberMembershipController::class, 'unfreeze']);
            Route::post('/member-memberships/{id}/extend', [MemberMembershipController::class, 'extend']);
            Route::post('/member-memberships/{id}/cancel', [MemberMembershipController::class, 'cancel']);
        });

        // Workout & Diet Libraries (Scoped to Gym or System Global)
        Route::get('/exercises', [ExerciseController::class, 'index']);
        Route::post('/exercises', [ExerciseController::class, 'store'])->middleware('permission:workouts.manage');
        Route::get('/workout-templates', [ExerciseController::class, 'workoutTemplates']);
        Route::get('/foods', [ExerciseController::class, 'foods']);
        Route::post('/foods', [ExerciseController::class, 'storeFood'])->middleware('permission:diet.manage');
        Route::get('/diet-templates', [ExerciseController::class, 'dietTemplates']);
        Route::get('/exercise-favourites', [ExerciseController::class, 'favourites']);
        Route::post('/exercise-favourites', [ExerciseController::class, 'addFavourite']);
        Route::delete('/exercise-favourites/{exerciseId}', [ExerciseController::class, 'removeFavourite']);
        Route::get('/fitness/suggest', [FitnessToolsController::class, 'suggest']);
        Route::get('/foods/{id}/similar', [FitnessToolsController::class, 'similarFoods'])->whereNumber('id');

        // Workout Routine Management
        Route::get('/workout-plans', [WorkoutPlanController::class, 'index']);
        Route::get('/workout-plans/{id}', [WorkoutPlanController::class, 'show']);
        Route::middleware('permission:workouts.manage')->group(function () {
            Route::post('/workout-plans', [WorkoutPlanController::class, 'store']);
            Route::post('/workout-plans/bulk-assign', [WorkoutPlanController::class, 'bulkAssign']);
            Route::put('/workout-plans/{id}', [WorkoutPlanController::class, 'update']);
            Route::post('/workout-plans/{id}/duplicate', [WorkoutPlanController::class, 'duplicate']);
            Route::patch('/workout-plans/{id}/status', [WorkoutPlanController::class, 'updateStatus']);
        });

        // Diet & Nutrition Plan Management
        Route::get('/diet-plans', [DietPlanController::class, 'index']);
        Route::get('/diet-plans/{id}', [DietPlanController::class, 'show']);
        Route::middleware('permission:diet.manage')->group(function () {
            Route::post('/diet-plans', [DietPlanController::class, 'store']);
            Route::post('/diet-plans/bulk-assign', [DietPlanController::class, 'bulkAssign']);
            Route::post('/diet-plans/{id}/swap-item', [FitnessToolsController::class, 'swapDietItem'])->whereNumber('id');
            Route::put('/diet-plans/{id}', [DietPlanController::class, 'update']);
            Route::post('/diet-plans/{id}/duplicate', [DietPlanController::class, 'duplicate']);
            Route::patch('/diet-plans/{id}/status', [DietPlanController::class, 'updateStatus']);
        });

        // Gym-Specific Exercise Video Library & Overrides
        Route::prefix('exercise-library')->group(function () {
            Route::get('/', [GymExerciseLibraryController::class, 'index']);
            Route::get('/categories', [GymExerciseLibraryController::class, 'categories']);
            Route::get('/settings/config', [GymExerciseLibraryController::class, 'getSettings']);
            Route::get('/{id}', [GymExerciseLibraryController::class, 'show']);

            Route::middleware('permission:workouts.manage')->group(function () {
                Route::put('/settings/config', [GymExerciseLibraryController::class, 'updateSettings']);
                Route::post('/{id}/custom-video', [GymExerciseLibraryController::class, 'storeCustomVideo']);
                Route::post('/{id}/toggle-override', [GymExerciseLibraryController::class, 'toggleOverride']);
                Route::post('/{id}/restore-default', [GymExerciseLibraryController::class, 'restoreDefault']);
            });
        });

        // Phase 10: find a member from a scanned pass without checking them in (counter "Scan pass")
        Route::post('/attendance/resolve-pass', [AttendanceController::class, 'resolvePass'])
            ->middleware('permission:attendance.record|payments.record');

        // Module 3: Attendance & Access Control
        Route::middleware('module:attendance')->group(function () {
            Route::middleware('permission:attendance.view')->group(function () {
                Route::get('/attendance', [AttendanceController::class, 'index']);
                Route::get('/attendance/today-stats', [AttendanceController::class, 'todayStats']);
                Route::get('/attendance/qr-codes', [GymQrCodeController::class, 'index']);
                Route::get('/attendance/qr-codes/{id}', [GymQrCodeController::class, 'show']);
                Route::get('/attendance/qr-codes/{id}/activity', [GymQrCodeController::class, 'activity']);
                Route::get('/visitor-passes', [VisitorPassController::class, 'index']);
                Route::get('/visitor-passes/{id}', [VisitorPassController::class, 'show']);
            });

            Route::middleware('permission:attendance.record')->group(function () {
                Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn']);
                Route::post('/attendance/qr-check-in', [AttendanceController::class, 'qrCheckIn']);
                Route::post('/attendance/{id}/check-out', [AttendanceController::class, 'checkOut']);
                Route::post('/attendance/scan-member-pass', [SelfCheckInController::class, 'scanMemberPass']);
                Route::post('/visitor-passes/manual-register', [VisitorPassController::class, 'manualRegister']);
            });

            // Staff punch in/out for themselves (any staff role)
            Route::post('/attendance/staff/punch', [StaffAttendanceController::class, 'punch']);
            Route::get('/attendance/staff/me', [StaffAttendanceController::class, 'me']);
            Route::middleware('permission:staff.view')->group(function () {
                Route::get('/attendance/staff/today', [StaffAttendanceController::class, 'today']);
                Route::get('/attendance/staff/month', [StaffAttendanceController::class, 'month']);
            });
            Route::middleware('permission:attendance.record')->group(function () {
                Route::get('/attendance/kiosk/status', [StaffAttendanceController::class, 'kioskStatus']);
                Route::post('/attendance/kiosk/unlock', [StaffAttendanceController::class, 'unlockKiosk']);
            });
            Route::post('/attendance/kiosk/pin', [StaffAttendanceController::class, 'setKioskPin'])->middleware('permission:settings.edit');

            Route::middleware('permission:attendance.manage')->group(function () {
                Route::post('/attendance/qr-codes', [GymQrCodeController::class, 'store']);
                Route::put('/attendance/qr-codes/{id}', [GymQrCodeController::class, 'update']);
                Route::post('/attendance/qr-codes/{id}/regenerate', [GymQrCodeController::class, 'regenerate']);
                Route::post('/attendance/qr-codes/{id}/toggle-status', [GymQrCodeController::class, 'toggleStatus']);
            });
        });

        // Module 4: Financial Management & Cash Flow
        Route::middleware('module:finance')->group(function () {
            Route::middleware('permission:payments.view')->group(function () {
                Route::apiResource('payments', PaymentController::class)->only(['index', 'show']);
                Route::get('/invoices', [InvoiceController::class, 'index']);
                Route::get('/invoices/{id}', [InvoiceController::class, 'show']);
                Route::get('/pending-payments', [PendingPaymentController::class, 'index']);
                Route::get('/pending-payments/aging', [PendingPaymentController::class, 'aging']);
                Route::get('/pending-payments/discounts', [PendingPaymentController::class, 'discounts']);
            });

            Route::middleware('permission:payments.record')->group(function () {
                Route::apiResource('payments', PaymentController::class)->only(['store']);
                Route::post('/pending-payments/{id}/collect', [PendingPaymentController::class, 'collect']);
                Route::post('/pending-payments/{id}/reminder', [PendingPaymentController::class, 'reminder']);
            });

            Route::middleware('permission:payments.view|payments.record')->group(function () {
                Route::get('/receipts/{id}/link', [ReceiptController::class, 'link']);
            });

            Route::middleware('permission:payments.record|payments.refund')->group(function () {
                Route::post('/payments/{id}/void', [PaymentController::class, 'void']);
            });

            Route::middleware('permission:payments.refund')->group(function () {
                Route::post('/payments/{id}/refund', [PaymentController::class, 'refund']);
                Route::post('/invoices/{id}/cancel', [InvoiceController::class, 'cancel']);
            });

            Route::middleware('permission:payments.view|cash.view')->group(function () {
                Route::get('/money/today', [CashClosingController::class, 'moneyToday']);
            });

            Route::middleware('permission:cash.view|cash.manage')->group(function () {
                Route::get('/cash-closings/current', [CashClosingController::class, 'current']);
                Route::get('/cash-closings/history', [CashClosingController::class, 'history']);
            });
            Route::post('/cash-closings/close', [CashClosingController::class, 'close'])
                ->middleware('permission:cash.manage');

            Route::middleware('permission:expenses.view')->group(function () {
                Route::get('/expenses/summary', [ExpenseController::class, 'summary']);
                Route::apiResource('expenses', ExpenseController::class)->only(['index', 'show']);
            });
            Route::apiResource('expenses', ExpenseController::class)
                ->only(['store', 'update', 'destroy'])
                ->middleware('permission:expenses.manage');
            Route::post('/expenses/{id}/confirm', [ExpenseController::class, 'confirmDraft'])
                ->middleware('permission:expenses.manage');

            Route::get('/reports/attendance', [ReportController::class, 'attendance'])
                ->middleware('permission:reports.attendance|reports.financial');
            Route::middleware('permission:reports.financial')->group(function () {
                Route::get('/reports/questions', [ReportController::class, 'questions']);
                Route::get('/reports/daily', [ReportController::class, 'daily']);
                Route::get('/reports/monthly', [ReportController::class, 'monthly']);
                Route::get('/reports/memberships', [ReportController::class, 'memberships']);
                Route::get('/reports/dues', [ReportController::class, 'dues']);
                Route::get('/reports/expenses', [ReportController::class, 'expenses']);
                Route::get('/reports/branch-revenue', [ReportController::class, 'branchRevenue']);
                Route::get('/reports/aging', [ReportController::class, 'aging']);
                Route::get('/reports/discounts', [ReportController::class, 'discounts']);
                Route::get('/reports/sales-vs-collections', [ReportController::class, 'salesVsCollections']);
                Route::get('/reports/export/{type}', [ReportController::class, 'exportCsv']);
            });
        });

        // Multi-Branch Management
        Route::apiResource('branches', BranchController::class)->only(['index']);
        Route::apiResource('branches', BranchController::class)
            ->only(['show'])
            ->middleware('permission:branches.view');
        Route::apiResource('branches', BranchController::class)
            ->only(['store', 'update', 'destroy'])
            ->middleware('permission:branches.manage');

        // Module 6: Staff, Trainers & PT
        Route::middleware('module:pt_trainers')->group(function () {
            Route::middleware('permission:trainers.view')->group(function () {
                Route::get('/trainers', [TrainerController::class, 'index']);
                Route::get('/pt-sessions', [TrainerController::class, 'sessions']);
                Route::get('/staff-leaves', [TrainerController::class, 'leaves']);
            });

            Route::post('/staff-leaves', [TrainerController::class, 'applyLeave']);

            Route::middleware('permission:trainers.manage')->group(function () {
                Route::post('/trainers/{id}/assign-member', [TrainerController::class, 'assignMember']);
                Route::post('/pt-sessions', [TrainerController::class, 'scheduleSession']);
                Route::post('/staff-leaves/{id}/review', [TrainerController::class, 'reviewLeave']);
                Route::get('/trainers/performance-report', [TrainerController::class, 'performanceReport']);
            });

            Route::post('/pt-sessions/{id}/complete', [TrainerController::class, 'completeSession'])
                ->middleware('permission:trainers.manage|workouts.manage');

            Route::middleware('permission:workouts.manage|trainers.manage')->group(function () {
                Route::get('/trainer-portal/dashboard', [TrainerPortalController::class, 'dashboard']);
                Route::get('/trainer-portal/members', [TrainerPortalController::class, 'members']);
                Route::get('/trainer-portal/sessions', [TrainerPortalController::class, 'sessions']);
                Route::post('/trainer-portal/sessions/{id}/complete', [TrainerPortalController::class, 'completeSession']);
                Route::post('/trainer-portal/assign-workout', [TrainerPortalController::class, 'assignWorkout']);
                Route::post('/trainer-portal/log-progress', [TrainerPortalController::class, 'logProgress']);
                Route::get('/trainer-portal/fitness-overview', [TrainerPortalController::class, 'fitnessOverview']);
                Route::get('/trainer-portal/member/{id}/fitness', [TrainerPortalController::class, 'memberFitnessDetail']);
                Route::post('/trainer-portal/assign-diet', [TrainerPortalController::class, 'assignDiet']);
            });
        });

        // Module 7: Leads & CRM
        Route::middleware('module:leads_crm')->group(function () {
            Route::middleware('permission:leads.view')->group(function () {
                Route::get('/leads/stats', [LeadController::class, 'stats']);
                Route::apiResource('leads', LeadController::class)->only(['index', 'show']);
            });
            Route::middleware('permission:leads.manage')->group(function () {
                Route::apiResource('leads', LeadController::class)->only(['store', 'update', 'destroy']);
                Route::post('/leads/{id}/follow-up', [LeadController::class, 'addFollowup']);
                Route::post('/leads/{id}/book-trial', [LeadController::class, 'bookTrial']);
                Route::post('/leads/{id}/convert', [LeadController::class, 'convert']);
                Route::post('/leads/{id}/mark-lost', [LeadController::class, 'markLost']);
            });
        });

        // Inventory, Retail POS & Profitability
        Route::middleware('module:pos_inventory')->group(function () {
            Route::middleware('permission:products.view|inventory.view')->group(function () {
                Route::get('/products/categories', [ProductController::class, 'categories']);
                Route::get('/products/barcode/{code}', [ProductController::class, 'barcodeLookup']);
                Route::apiResource('products', ProductController::class)->only(['index', 'show']);
                Route::get('/inventory/movements', [InventoryController::class, 'movements']);
                Route::get('/inventory/low-stock', [InventoryController::class, 'lowStockAlerts']);
                Route::get('/inventory/expiring', [InventoryController::class, 'expiringAlerts']);
            });

            Route::apiResource('products', ProductController::class)
                ->only(['store', 'update', 'destroy'])
                ->middleware('permission:products.manage');

            Route::middleware('permission:inventory.manage')->group(function () {
                Route::post('/inventory/adjust', [InventoryController::class, 'adjustStock']);
                Route::post('/inventory/transfers', [InventoryController::class, 'transferStock']);
            });

            Route::middleware('permission:suppliers.view')->group(function () {
                Route::get('/suppliers/{id}/ledger', [SupplierController::class, 'ledger']);
                Route::apiResource('suppliers', SupplierController::class)->only(['index', 'show']);
                Route::apiResource('purchase-invoices', PurchaseInvoiceController::class)->only(['index', 'show']);
            });

            Route::middleware('permission:suppliers.manage')->group(function () {
                Route::post('/suppliers/{id}/payments', [SupplierController::class, 'recordPayment']);
                Route::apiResource('suppliers', SupplierController::class)->only(['store', 'update', 'destroy']);
                Route::apiResource('purchase-invoices', PurchaseInvoiceController::class)->only(['store']);
            });

            Route::middleware('permission:pos.view')->group(function () {
                Route::get('/pos/orders', [PosController::class, 'orders']);
                Route::get('/pos/orders/{id}', [PosController::class, 'show']);
            });
            Route::post('/pos/checkout', [PosController::class, 'checkout'])->middleware('permission:pos.sell');
            Route::post('/pos/orders/{id}/refund', [PosController::class, 'refund'])->middleware('permission:pos.refund');

            Route::middleware('permission:profitability.view')->group(function () {
                Route::get('/profitability/overview', [ProfitabilityController::class, 'overview']);
                Route::get('/profitability/product-performance', [ProfitabilityController::class, 'productPerformance']);
                Route::get('/profitability/slow-moving', [ProfitabilityController::class, 'slowMoving']);
                Route::get('/profitability/stock-loss', [ProfitabilityController::class, 'stockLoss']);
                Route::get('/profitability/branch-matrix', [ProfitabilityController::class, 'branchMatrix']);
            });
        });

        // Module: WhatsApp Business Automation & Reminder Run
        Route::middleware('module:whatsapp')->group(function () {
            Route::middleware('permission:whatsapp.view')->group(function () {
                Route::get('/whatsapp/templates', [WhatsAppController::class, 'templates']);
                Route::get('/whatsapp/logs', [WhatsAppController::class, 'logs']);
                Route::get('/reminders/rules', [ReminderController::class, 'rules']);
                Route::get('/reminders/history', [ReminderController::class, 'history']);
                Route::get('/reminders/stats', [ReminderController::class, 'stats']);
            });
            Route::middleware('permission:whatsapp.send')->group(function () {
                Route::post('/whatsapp/send', [WhatsAppController::class, 'send']);
                Route::get('/reminders/run', [ReminderController::class, 'run']);
                Route::post('/reminders/open', [ReminderController::class, 'open']);
                Route::post('/reminders/{id}/result', [ReminderController::class, 'result']);
            });
            Route::middleware('permission:whatsapp.manage')->group(function () {
                Route::put('/whatsapp/templates/{id}', [WhatsAppController::class, 'updateTemplate']);
                Route::put('/reminders/rules', [ReminderController::class, 'updateRules']);
                Route::post('/reminders/templates/{id}/reset', [ReminderController::class, 'resetTemplate']);
                Route::get('/reminders/api-settings', [ReminderController::class, 'getApiSettings']);
                Route::put('/reminders/api-settings', [ReminderController::class, 'updateApiSettings']);
            });
        });

        // Module: AI Gym Business Advisor
        Route::middleware('module:ai_advisor')->group(function () {
            Route::middleware('permission:ai.view')->group(function () {
                Route::get('/ai-advisor/insights', [AiAdvisorController::class, 'insights']);
                Route::post('/ai-advisor/ask', [AiAdvisorController::class, 'ask']);
            });
        });

        // SaaS Subscription Billing (route names preserved for EnsureGymAccess expired bypass)
        Route::middleware('permission:billing.manage')->group(function () {
            Route::get('/billing', [BillingController::class, 'index'])->name('billing.index');
            Route::post('/billing/order', [BillingController::class, 'order'])->name('billing.order');
            Route::post('/billing/verify', [BillingController::class, 'verify'])->name('billing.verify');
        });

        // Gym Settings, Dynamic Branding & Module Activation
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::get('/settings/modules', [SettingsController::class, 'modules']);
        Route::middleware('permission:settings.edit|branding.edit')->group(function () {
            Route::put('/settings', [SettingsController::class, 'update']);
            Route::put('/settings/modules', [SettingsController::class, 'updateModules']);
            Route::post('/settings/logo', [SettingsController::class, 'uploadLogo']);
            Route::delete('/settings/logo', [SettingsController::class, 'removeLogo']);
        });

        // Gym Razorpay Gateway Settings (Owner only)
        Route::middleware('permission:settings.edit')->prefix('settings/online-payments')->group(function () {
            Route::get('/', [OnlinePaymentSettingsController::class, 'show']);
            Route::put('/', [OnlinePaymentSettingsController::class, 'update']);
            Route::post('/test', [OnlinePaymentSettingsController::class, 'test']);
        });

        // Tenant Audit Trail
        Route::get('/audit-logs', [AuditLogController::class, 'index'])->middleware('permission:settings.edit');
    });
});
