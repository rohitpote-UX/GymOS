<?php

namespace App\Services;

use App\Models\Gym;
use App\Models\WhatsAppLog;
use App\Models\WhatsAppTemplate;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsAppService
{
    public const CORE_CATEGORIES = [
        'welcome',
        'payment_receipt',
        'renewal_reminder',
        'attendance',
        'trial_booking',
        'lead_followup',
        'payment_due',
    ];

    public const REMINDER_CATEGORIES = [
        'due_before',
        'due_today',
        'due_after',
        'plan_ending',
        'plan_ended',
        'winback',
        'absent',
        'birthday',
        'new_member',
    ];

    /**
     * Default multilingual system templates for gym operations and reminder rules.
     */
    public static function defaultTemplates(string $language = 'en'): array
    {
        $templates = [
            'en' => [
                'welcome' => [
                    'name' => 'membership_welcome_alert_en',
                    'body' => 'Welcome to {gym_name}, {member_name}! Your {plan_name} membership is active until {expiry_date}. Your Member ID is {member_code}. Reach out to reception if you need anything!',
                    'variables' => ['gym_name', 'member_name', 'plan_name', 'expiry_date', 'member_code'],
                ],
                'payment_receipt' => [
                    'name' => 'payment_receipt_instant_en',
                    'body' => 'Receipt #{receipt_number} from {gym_name}: Received ₹{amount} from {member_name} via {payment_method}. Remaining account balance: ₹{balance_due}. Thank you for choosing us!',
                    'variables' => ['receipt_number', 'gym_name', 'amount', 'member_name', 'payment_method', 'balance_due'],
                ],
                'renewal_reminder' => [
                    'name' => 'membership_renewal_notice_en',
                    'body' => 'Hi {member_name}, your membership at {gym_name} expires in {days_left} days on {expiry_date}. Renew today at reception or via your member portal to keep your fitness momentum going!',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'attendance' => [
                    'name' => 'attendance_checkin_alert_en',
                    'body' => 'Check-in confirmed! Welcome to {gym_name} ({branch_name}), {member_name}. Check-in time: {check_in_time}. Have a powerful workout!',
                    'variables' => ['gym_name', 'branch_name', 'member_name', 'check_in_time'],
                ],
                'trial_booking' => [
                    'name' => 'trial_booking_confirmation_en',
                    'body' => 'Hi {lead_name}, your free fitness trial at {gym_name} ({branch_name}) is confirmed for {trial_date} at {trial_time}. Our trainer will guide you through your first workout!',
                    'variables' => ['lead_name', 'gym_name', 'branch_name', 'trial_date', 'trial_time'],
                ],
                'lead_followup' => [
                    'name' => 'lead_followup_inquiry_en',
                    'body' => 'Hi {lead_name}, following up from {gym_name}. We have an exclusive seasonal enrolment incentive valid this week. When would you like to drop in for a quick tour?',
                    'variables' => ['lead_name', 'gym_name'],
                ],
                'payment_due' => [
                    'name' => 'overdue_payment_reminder_en',
                    'body' => 'Payment Notice from {gym_name}: An outstanding fee balance of ₹{balance_due} is pending on your account ({member_name}). Please settle your dues via reception or online.',
                    'variables' => ['gym_name', 'balance_due', 'member_name'],
                ],
                // Phase 12 reminder templates (short, polite, <= 300 chars)
                'due_before' => [
                    'name' => 'reminder_due_before_en',
                    'body' => 'Hi {member_name}, a quick note from {gym_name}: ₹{amount} fee is due on {due_date}. {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_today' => [
                    'name' => 'reminder_due_today_en',
                    'body' => 'Hi {member_name}, your fee of ₹{amount} at {gym_name} is due today ({due_date}). {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_after' => [
                    'name' => 'reminder_due_after_en',
                    'body' => 'Hi {member_name}, ₹{amount} fee at {gym_name} is pending since {due_date}. Please pay at your convenience. {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'plan_ending' => [
                    'name' => 'reminder_plan_ending_en',
                    'body' => 'Hi {member_name}, your {gym_name} plan ends in {days_left} days ({expiry_date}). Renew at the desk to stay on track.',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'plan_ended' => [
                    'name' => 'reminder_plan_ended_en',
                    'body' => 'Hi {member_name}, your {gym_name} plan ended on {expiry_date}. Drop by the desk whenever you are ready to renew.',
                    'variables' => ['member_name', 'gym_name', 'expiry_date'],
                ],
                'winback' => [
                    'name' => 'reminder_winback_en',
                    'body' => 'Hi {member_name}, we miss seeing you at {gym_name}! Come back for a workout this week and check our renewal plans at the desk.',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'absent' => [
                    'name' => 'reminder_absent_en',
                    'body' => 'Hi {member_name}, haven\'t seen you at {gym_name} for {days_left} days. Hope all is well — see you on the floor soon!',
                    'variables' => ['member_name', 'gym_name', 'days_left'],
                ],
                'birthday' => [
                    'name' => 'reminder_birthday_en',
                    'body' => 'Happy Birthday {member_name}! Wishing you strength and good health ahead from the entire {gym_name} team.',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'new_member' => [
                    'name' => 'reminder_new_member_en',
                    'body' => 'Hi {member_name}, how was your first week at {gym_name}? Let our trainer know if you need any help with workouts or diet.',
                    'variables' => ['member_name', 'gym_name'],
                ],
            ],
            'mr' => [
                'welcome' => [
                    'name' => 'membership_welcome_alert_mr',
                    'body' => '{gym_name} मध्ये आपले सहर्ष स्वागत, {member_name}! आपली {plan_name} योजना {expiry_date} पर्यंत सक्रिय आहे. आपला सदस्य आयडी {member_code} आहे. कोणत्याही मदतीसाठी स्वागत कक्षाशी संपर्क साधा!',
                    'variables' => ['gym_name', 'member_name', 'plan_name', 'expiry_date', 'member_code'],
                ],
                'payment_receipt' => [
                    'name' => 'payment_receipt_instant_mr',
                    'body' => '{gym_name} कडून पावती #{receipt_number}: {member_name} यांच्याकडून {payment_method} द्वारे ₹{amount} प्राप्त झाले. शिल्लक थकबाकी: ₹{balance_due}. आमच्यासोबत जोडले गेल्याबद्दल धन्यवाद!',
                    'variables' => ['receipt_number', 'gym_name', 'amount', 'member_name', 'payment_method', 'balance_due'],
                ],
                'renewal_reminder' => [
                    'name' => 'membership_renewal_notice_mr',
                    'body' => 'नमस्कार {member_name}, {gym_name} मधील आपली सदस्यता {days_left} दिवसांत दिनांक {expiry_date} रोजी समाप्त होत आहे. अखंड तंदुरुस्तीसाठी आजच नूतनीकरण करा!',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'attendance' => [
                    'name' => 'attendance_checkin_alert_mr',
                    'body' => 'हजेरी नोंदवली! {gym_name} ({branch_name}) मध्ये आपले स्वागत, {member_name}. हजेरी वेळ: {check_in_time}. उत्तम व्यायाम करा!',
                    'variables' => ['gym_name', 'branch_name', 'member_name', 'check_in_time'],
                ],
                'trial_booking' => [
                    'name' => 'trial_booking_confirmation_mr',
                    'body' => 'नमस्कार {lead_name}, {gym_name} ({branch_name}) मधील आपला विनामूल्य फिटनेस ट्रायल दिनांक {trial_date} रोजी {trial_time} वाजता निश्चित झाला आहे. आपले स्वागत आहे!',
                    'variables' => ['lead_name', 'gym_name', 'branch_name', 'trial_date', 'trial_time'],
                ],
                'lead_followup' => [
                    'name' => 'lead_followup_inquiry_mr',
                    'body' => 'नमस्कार {lead_name}, {gym_name} कडून सप्रेम नमस्कार. या आठवड्यात आमच्याकडे विशेष प्रवेश ऑफर सुरू आहे. आपण कधी भेट देऊ इच्छिता?',
                    'variables' => ['lead_name', 'gym_name'],
                ],
                'payment_due' => [
                    'name' => 'overdue_payment_reminder_mr',
                    'body' => '{gym_name} कडून देयक सूचना: आपल्या खात्यावर ({member_name}) ₹{balance_due} ची थकबाकी प्रलंबित आहे. कृपया स्वागत कक्षात किंवा ऑनलाइन शुल्क जमा करावे.',
                    'variables' => ['gym_name', 'balance_due', 'member_name'],
                ],
                'due_before' => [
                    'name' => 'reminder_due_before_mr',
                    'body' => 'नमस्कार {member_name}, {gym_name} कडून आठवण: तुमची ₹{amount} फी {due_date} ला भरायची आहे. {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_today' => [
                    'name' => 'reminder_due_today_mr',
                    'body' => 'नमस्कार {member_name}, {gym_name} ची ₹{amount} फी आज ({due_date}) भरायची आहे. {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_after' => [
                    'name' => 'reminder_due_after_mr',
                    'body' => 'नमस्कार {member_name}, {gym_name} ची ₹{amount} फी {due_date} पासून बाकी आहे. कृपया सोयीनुसार भरा. {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'plan_ending' => [
                    'name' => 'reminder_plan_ending_mr',
                    'body' => 'नमस्कार {member_name}, तुमची {gym_name} मेंबरशिप {days_left} दिवसांत ({expiry_date}) संपेल. व्यायाम चालू ठेवण्यासाठी डेस्कवर रिन्यू करा.',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'plan_ended' => [
                    'name' => 'reminder_plan_ended_mr',
                    'body' => 'नमस्कार {member_name}, तुमचा {gym_name} प्लॅन {expiry_date} ला संपला आहे. पुन्हा सुरू करण्यासाठी डेस्कवर नक्की या.',
                    'variables' => ['member_name', 'gym_name', 'expiry_date'],
                ],
                'winback' => [
                    'name' => 'reminder_winback_mr',
                    'body' => 'नमस्कार {member_name}, तुम्ही {gym_name} मध्ये आला नाहीत, आमची टीम तुमची वाट पाहत आहे. या आठवड्यात पुन्हा सुरू करूया!',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'absent' => [
                    'name' => 'reminder_absent_mr',
                    'body' => 'नमस्कार {member_name}, {days_left} दिवसांपासून तुम्ही {gym_name} ला आला नाहीत. सगळं ठीक आहे ना? लवकरच जिममध्ये भेटू!',
                    'variables' => ['member_name', 'gym_name', 'days_left'],
                ],
                'birthday' => [
                    'name' => 'reminder_birthday_mr',
                    'body' => 'वाढदिवसाच्या खूप खूप शुभेच्छा {member_name}! {gym_name} टीमकडून तुम्हाला उत्तम आरोग्याच्या शुभेच्छा.',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'new_member' => [
                    'name' => 'reminder_new_member_mr',
                    'body' => 'नमस्कार {member_name}, {gym_name} मधला तुमचा पहिला आठवडा कसा वाटला? वर्कआउट किंवा डाएटसाठी कधीही ट्रेनरला विचारा.',
                    'variables' => ['member_name', 'gym_name'],
                ],
            ],
            'hi' => [
                'welcome' => [
                    'name' => 'membership_welcome_alert_hi',
                    'body' => '{gym_name} में आपका सहर्ष स्वागत है, {member_name}! आपकी {plan_name} सदस्यता {expiry_date} तक सक्रिय है। आपकी सदस्य आईडी {member_code} है। किसी भी सहायता के लिए स्वागत डेस्क से संपर्क करें!',
                    'variables' => ['gym_name', 'member_name', 'plan_name', 'expiry_date', 'member_code'],
                ],
                'payment_receipt' => [
                    'name' => 'payment_receipt_instant_hi',
                    'body' => '{gym_name} से रसीद #{receipt_number}: {member_name} से {payment_method} द्वारा ₹{amount} प्राप्त हुए। शेष बकाया: ₹{balance_due}। हमारे साथ जुड़ने के लिए धन्यवाद!',
                    'variables' => ['receipt_number', 'gym_name', 'amount', 'member_name', 'payment_method', 'balance_due'],
                ],
                'renewal_reminder' => [
                    'name' => 'membership_renewal_notice_hi',
                    'body' => 'नमस्ते {member_name}, {gym_name} में आपकी सदस्यता {days_left} दिनों में दिनांक {expiry_date} को समाप्त हो रही है। अपनी फिटनेस यात्रा जारी रखने के लिए आज ही नवीनीकरण करें!',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'attendance' => [
                    'name' => 'attendance_checkin_alert_hi',
                    'body' => 'चेक-इन सफल! {gym_name} ({branch_name}) में आपका स्वागत है, {member_name}। उपस्थिति समय: {check_in_time}। आपका वर्कआउट शानदार रहे!',
                    'variables' => ['gym_name', 'branch_name', 'member_name', 'check_in_time'],
                ],
                'trial_booking' => [
                    'name' => 'trial_booking_confirmation_hi',
                    'body' => 'नमस्ते {lead_name}, {gym_name} ({branch_name}) में आपका निःशुल्क फिटनेस ट्रायल {trial_date} को {trial_time} बजे निश्चित किया गया है। हमारे ट्रेनर आपका मार्गदर्शन करेंगे!',
                    'variables' => ['lead_name', 'gym_name', 'branch_name', 'trial_date', 'trial_time'],
                ],
                'lead_followup' => [
                    'name' => 'lead_followup_inquiry_hi',
                    'body' => 'नमस्ते {lead_name}, {gym_name} से संपर्क कर रहे हैं। इस सप्ताह नए सदस्यों के लिए विशेष ऑफर उपलब्ध है। क्या आप जिम विजिट के लिए आ सकते हैं?',
                    'variables' => ['lead_name', 'gym_name'],
                ],
                'payment_due' => [
                    'name' => 'overdue_payment_reminder_hi',
                    'body' => '{gym_name} से देय सूचना: आपके खाते ({member_name}) पर ₹{balance_due} का बकाया शुल्क लंबित है। कृपया रिसेप्शन पर या ऑनलाइन भुगतान करें।',
                    'variables' => ['gym_name', 'balance_due', 'member_name'],
                ],
                'due_before' => [
                    'name' => 'reminder_due_before_hi',
                    'body' => 'नमस्ते {member_name}, {gym_name} से याद दिला रहे हैं: आपकी ₹{amount} फीस {due_date} को देय है। {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_today' => [
                    'name' => 'reminder_due_today_hi',
                    'body' => 'नमस्ते {member_name}, {gym_name} की ₹{amount} फीस आज ({due_date}) जमा करनी है। {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'due_after' => [
                    'name' => 'reminder_due_after_hi',
                    'body' => 'नमस्ते {member_name}, {gym_name} की ₹{amount} फीस {due_date} से बाकी है। कृपया सुविधा अनुसार भरें। {pay_link}',
                    'variables' => ['member_name', 'gym_name', 'amount', 'due_date', 'pay_link'],
                ],
                'plan_ending' => [
                    'name' => 'reminder_plan_ending_hi',
                    'body' => 'नमस्ते {member_name}, आपका {gym_name} प्लान {days_left} दिन में ({expiry_date}) खत्म हो रहा है। डेस्क पर रिन्यू कराएं।',
                    'variables' => ['member_name', 'gym_name', 'days_left', 'expiry_date'],
                ],
                'plan_ended' => [
                    'name' => 'reminder_plan_ended_hi',
                    'body' => 'नमस्ते {member_name}, आपका {gym_name} प्लान {expiry_date} को खत्म हो गया है। फिर शुरू करने के लिए डेस्क पर मिलें।',
                    'variables' => ['member_name', 'gym_name', 'expiry_date'],
                ],
                'winback' => [
                    'name' => 'reminder_winback_hi',
                    'body' => 'नमस्ते {member_name}, काफी दिनों से {gym_name} में मुलाकात नहीं हुई! इस हफ्ते वर्कआउट फिर से शुरू करें।',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'absent' => [
                    'name' => 'reminder_absent_hi',
                    'body' => 'नमस्ते {member_name}, {days_left} दिनों से आप {gym_name} नहीं आए। सब ठीक है न? जल्दी ही जिम में मिलते हैं!',
                    'variables' => ['member_name', 'gym_name', 'days_left'],
                ],
                'birthday' => [
                    'name' => 'reminder_birthday_hi',
                    'body' => 'जन्मदिन की ढेर सारी शुभकामनाएं {member_name}! {gym_name} की पूरी टीम की तरफ से अच्छी सेहत की कामना।',
                    'variables' => ['member_name', 'gym_name'],
                ],
                'new_member' => [
                    'name' => 'reminder_new_member_hi',
                    'body' => 'नमस्ते {member_name}, {gym_name} में आपका पहला हफ्ता कैसा रहा? वर्कआउट या डाइट में कोई मदद चाहिए तो ट्रेनर से जरूर पूछें।',
                    'variables' => ['member_name', 'gym_name'],
                ],
            ],
        ];

        return $templates[$language] ?? $templates['en'];
    }

    /**
     * Format clean 91-prefixed phone digits for WhatsApp Graph API & wa.me links.
     */
    public static function cleanPhone(string $phone): string
    {
        $clean = preg_replace('/\D/', '', $phone) ?? '';
        if (strlen($clean) === 10) {
            return '91' . $clean;
        }
        return $clean;
    }

    public static function buildWaUrl(string $phone, string $body): string
    {
        return 'https://wa.me/' . self::cleanPhone($phone) . '?text=' . rawurlencode($body);
    }

    /**
     * Resolve effective WhatsApp Cloud API credentials for a gym (per-gym encrypted settings override global env).
     */
    public static function resolveApiCredentials(?Gym $gym = null): array
    {
        if ($gym) {
            $cfg = $gym->settings['whatsapp_api'] ?? null;
            if (is_array($cfg) && !empty($cfg['enabled'])) {
                $phoneId = trim((string) ($cfg['phone_number_id'] ?? ''));
                $enc = $cfg['access_token_encrypted'] ?? null;
                $token = '';
                if (is_string($enc) && $enc !== '') {
                    try {
                        $token = Crypt::decryptString($enc);
                    } catch (\Throwable) {
                        $token = '';
                    }
                }
                if ($phoneId !== '' && $token !== '') {
                    return [
                        'configured' => true,
                        'token' => $token,
                        'phone_number_id' => $phoneId,
                        'template_names' => is_array($cfg['template_names'] ?? null) ? $cfg['template_names'] : [],
                    ];
                }
            }
        }

        $envToken = trim((string) config('services.whatsapp.token', ''));
        $envPhoneId = trim((string) config('services.whatsapp.phone_number_id', ''));
        if ($envToken !== '' && $envPhoneId !== '') {
            return [
                'configured' => true,
                'token' => $envToken,
                'phone_number_id' => $envPhoneId,
                'template_names' => [],
            ];
        }

        return [
            'configured' => false,
            'token' => '',
            'phone_number_id' => '',
            'template_names' => [],
        ];
    }

    /**
     * Dispatch a message cleanly: uses Meta Cloud API when configured, or returns link-mode `opened` (never fake `sent`).
     */
    public function dispatchMessage(
        int $gymId,
        string $recipientPhone,
        string $recipientName,
        string $category,
        array $variables,
        ?int $branchId = null,
        string $language = 'en'
    ): WhatsAppLog {
        $result = $this->dispatchWithResult($gymId, $recipientPhone, $recipientName, $category, $variables, $branchId, $language);
        return $result['log'];
    }

    public function dispatchWithResult(
        int $gymId,
        string $recipientPhone,
        string $recipientName,
        string $category,
        array $variables,
        ?int $branchId = null,
        string $language = 'en'
    ): array {
        $cleanPhone = self::cleanPhone($recipientPhone);
        $lang = in_array($language, ['en', 'mr', 'hi'], true) ? $language : 'en';
        $categoryDefaults = self::defaultTemplates($lang)[$category] ?? self::defaultTemplates('en')[$category] ?? null;

        $template = WhatsAppTemplate::firstOrCreate(
            ['gym_id' => $gymId, 'category' => $category, 'language' => $lang],
            [
                'template_name' => $categoryDefaults['name'] ?? "gym_{$category}_{$lang}",
                'body_text' => $categoryDefaults['body'] ?? 'Message from your gym',
                'variables' => $categoryDefaults['variables'] ?? [],
                'is_approved' => true,
                'status' => 'approved',
            ]
        );

        $body = $template->body_text;
        foreach ($variables as $key => $val) {
            $body = str_replace("{{$key}}", (string) $val, $body);
        }

        $gym = Gym::find($gymId);
        $creds = self::resolveApiCredentials($gym);
        $waUrl = self::buildWaUrl($cleanPhone, $body);

        $status = 'opened';
        $mode = 'link';
        $providerMsgId = null;
        $errorMsg = null;

        if ($creds['configured']) {
            $mode = 'api';
            try {
                $response = Http::withToken($creds['token'])
                    ->timeout(8)
                    ->post("https://graph.facebook.com/v19.0/{$creds['phone_number_id']}/messages", [
                        'messaging_product' => 'whatsapp',
                        'to' => $cleanPhone,
                        'type' => 'text',
                        'text' => ['body' => $body],
                    ]);

                if ($response->successful()) {
                    $status = 'sent';
                    $providerMsgId = $response->json('messages.0.id');
                } else {
                    $status = 'failed';
                    $errorMsg = $response->json('error.message') ?? $response->body();
                }
            } catch (\Throwable $e) {
                $status = 'failed';
                $errorMsg = $e->getMessage();
                Log::error('WhatsApp dispatch error: ' . $e->getMessage());
            }
        }

        $log = WhatsAppLog::create([
            'gym_id' => $gymId,
            'branch_id' => $branchId,
            'template_id' => $template->id,
            'template_name' => $template->template_name,
            'recipient_phone' => $cleanPhone,
            'recipient_name' => $recipientName,
            'category' => $category,
            'message_body' => $body,
            'variables_payload' => $variables,
            'status' => $status,
            'provider_message_id' => $providerMsgId,
            'error_message' => $errorMsg,
            'sent_at' => $status === 'sent' ? now() : null,
            'delivered_at' => null,
        ]);

        return [
            'mode' => $mode,
            'wa_url' => $waUrl,
            'log' => $log,
        ];
    }

    /**
     * Send an approved Meta template with numbered parameters for automated business-initiated reminders.
     */
    public function sendApprovedTemplate(
        Gym $gym,
        string $recipientPhone,
        string $recipientName,
        string $category,
        string $templateName,
        string $language,
        array $parameters,
        string $renderedBody,
        ?int $branchId = null
    ): array {
        $creds = self::resolveApiCredentials($gym);
        $cleanPhone = self::cleanPhone($recipientPhone);

        if (!$creds['configured']) {
            return ['status' => 'skipped', 'log' => null, 'error' => 'API not configured'];
        }

        $langCode = match ($language) {
            'hi' => 'hi',
            'mr' => 'mr',
            default => 'en',
        };

        $bodyParams = array_map(fn ($v) => ['type' => 'text', 'text' => (string) $v], array_values($parameters));
        $components = count($bodyParams) > 0 ? [['type' => 'body', 'parameters' => $bodyParams]] : [];

        $status = 'queued';
        $providerMsgId = null;
        $errorMsg = null;

        try {
            $response = Http::withToken($creds['token'])
                ->timeout(8)
                ->post("https://graph.facebook.com/v19.0/{$creds['phone_number_id']}/messages", [
                    'messaging_product' => 'whatsapp',
                    'to' => $cleanPhone,
                    'type' => 'template',
                    'template' => [
                        'name' => $templateName,
                        'language' => ['code' => $langCode],
                        'components' => $components,
                    ],
                ]);

            if ($response->successful()) {
                $status = 'sent';
                $providerMsgId = $response->json('messages.0.id');
            } else {
                $status = 'failed';
                $errorMsg = $response->json('error.message') ?? $response->body();
            }
        } catch (\Throwable $e) {
            $status = 'failed';
            $errorMsg = $e->getMessage();
            Log::error('WhatsApp template job error: ' . $e->getMessage());
        }

        $log = WhatsAppLog::create([
            'gym_id' => $gym->id,
            'branch_id' => $branchId,
            'template_id' => null,
            'template_name' => $templateName,
            'recipient_phone' => $cleanPhone,
            'recipient_name' => $recipientName,
            'category' => $category,
            'message_body' => $renderedBody,
            'variables_payload' => $parameters,
            'status' => $status,
            'provider_message_id' => $providerMsgId,
            'error_message' => $errorMsg,
            'sent_at' => $status === 'sent' ? now() : null,
            'delivered_at' => null,
        ]);

        return [
            'status' => $status,
            'log' => $log,
            'error' => $errorMsg,
        ];
    }
}
