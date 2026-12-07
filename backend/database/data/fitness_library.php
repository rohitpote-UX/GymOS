<?php

/**
 * Indian fitness starter library (Phase 14).
 *
 * Loaded by `php artisan gym:sync-fitness-library` (also run by DatabaseSeeder).
 * The sync is idempotent: rows are matched by name (exercises, foods) or slug
 * (templates) and only system rows (is_system = true) are ever touched.
 *
 * Food values are approximate home-style portions. Diet template calories and
 * macros are NOT typed here: the sync adds them up from the food rows.
 */

$ex = fn (string $name, int $sets, string $reps, int $rest) => [
    'name' => $name, 'sets' => $sets, 'reps' => $reps, 'rest_seconds' => $rest,
];

// ---------------------------------------------------------------------------
// Day blocks (re-used by the workout templates below)
// ---------------------------------------------------------------------------
$blocks = [
    // Home / no equipment
    'home_a' => ['Full body A', [
        $ex('Bodyweight Squat', 3, '12', 60), $ex('Knee Push-up', 3, '10', 60), $ex('Glute Bridge', 3, '15', 45),
        $ex('Bird Dog', 3, '10 each side', 45), $ex('Front Plank', 3, '20s', 45),
    ]],
    'home_b' => ['Full body B', [
        $ex('Reverse Lunge', 3, '10 each leg', 60), $ex('Wall Push-up', 3, '15', 45), $ex('Resistance Band Row', 3, '12', 60),
        $ex('Side Plank', 3, '20s each side', 45), $ex('Jumping Jacks', 3, '30s', 30),
    ]],
    'home_c' => ['Cardio & core', [
        $ex('Jumping Jacks', 3, '30s', 30), $ex('Mountain Climbers', 3, '30s', 45), $ex('Wall Sit', 3, '30s', 45),
        $ex('Dead Bug', 3, '8 each side', 45), $ex('Brisk Walk', 1, '20 min', 0),
    ]],
    'home_d' => ['Legs & core', [
        $ex('Step-ups', 3, '10 each leg', 60), $ex('Bodyweight Squat', 3, '15', 60), $ex('Glute Bridge', 3, '15', 45),
        $ex('Knee Push-up', 3, '10', 60), $ex('Bird Dog', 3, '10 each side', 45),
    ]],

    // Fat loss (gym)
    'fl_a' => ['Lower body + cardio', [
        $ex('Goblet Squat', 3, '12', 60), $ex('Leg Press 45-Degree', 3, '12', 75), $ex('Step-ups', 3, '10 each leg', 60),
        $ex('Mountain Climbers', 3, '30s', 45), $ex('Incline Treadmill Power Walk', 1, '15 min', 0),
    ]],
    'fl_b' => ['Upper body + cardio', [
        $ex('Lat Pulldown (Wide Grip)', 3, '12', 60), $ex('Incline Dumbbell Press', 3, '12', 60), $ex('Seated Cable Row', 3, '12', 60),
        $ex('Seated Dumbbell Shoulder Press', 3, '12', 60), $ex('Jumping Jacks', 3, '40s', 30),
    ]],
    'fl_c' => ['Full body + core', [
        $ex('Romanian Deadlift (RDL)', 3, '12', 75), $ex('Standard Push-ups', 3, '10', 60), $ex('One-Arm Dumbbell Row', 3, '12 each arm', 60),
        $ex('Front Plank', 3, '30s', 45), $ex('Incline Treadmill Power Walk', 1, '20 min', 0),
    ]],
    'fl_d' => ['Cardio & core', [
        $ex('Incline Treadmill Power Walk', 1, '25 min', 0), $ex('Mountain Climbers', 3, '30s', 45), $ex('Jumping Jacks', 3, '40s', 30),
        $ex('Dead Bug', 3, '10 each side', 45), $ex('Side Plank', 3, '30s each side', 45),
    ]],

    // Gain weight / muscle
    'gw_full_a' => ['Full body A', [
        $ex('Barbell Back Squat', 4, '8', 120), $ex('Barbell Bench Press', 4, '8', 120), $ex('Lat Pulldown (Wide Grip)', 3, '10', 90),
        $ex('Front Plank', 3, '40s', 45),
    ]],
    'gw_full_b' => ['Full body B', [
        $ex('Romanian Deadlift (RDL)', 3, '10', 90), $ex('Overhead Barbell Military Press', 3, '8', 90), $ex('Seated Cable Row', 3, '10', 75),
        $ex('Barbell Bicep Curl', 3, '12', 60),
    ]],
    'gw_full_c' => ['Full body C', [
        $ex('Leg Press 45-Degree', 3, '12', 90), $ex('Incline Dumbbell Press', 3, '10', 90), $ex('Bent-over Barbell Row', 3, '10', 90),
        $ex('Tricep Rope Pushdown', 3, '12', 60),
    ]],
    'gw_upper_a' => ['Upper body A', [
        $ex('Barbell Bench Press', 4, '8-10', 120), $ex('Bent-over Barbell Row', 4, '8-10', 90), $ex('Overhead Barbell Military Press', 3, '10', 90),
        $ex('Lat Pulldown (Wide Grip)', 3, '10', 75), $ex('Barbell Bicep Curl', 3, '12', 60), $ex('Tricep Rope Pushdown', 3, '12', 60),
    ]],
    'gw_lower_a' => ['Lower body A', [
        $ex('Barbell Back Squat', 4, '8-10', 120), $ex('Romanian Deadlift (RDL)', 3, '10', 90), $ex('Leg Press 45-Degree', 3, '12', 90),
        $ex('Lying Leg Curl', 3, '12', 60), $ex('Standing Calf Raises', 4, '15', 45),
    ]],
    'gw_upper_b' => ['Upper body B', [
        $ex('Incline Dumbbell Press', 4, '10', 90), $ex('Seated Cable Row', 4, '10', 75), $ex('Dumbbell Lateral Raise', 3, '15', 45),
        $ex('Cable Face Pulls', 3, '15', 45), $ex('Dumbbell Hammer Curl', 3, '12', 60), $ex('Skull Crushers (EZ Bar Lying Extension)', 3, '12', 60),
    ]],
    'gw_lower_b' => ['Lower body B', [
        $ex('Leg Press 45-Degree', 4, '10', 90), $ex('Goblet Squat', 3, '12', 75), $ex('Step-ups', 3, '10 each leg', 60),
        $ex('Lying Leg Curl', 3, '12', 60), $ex('Hanging Leg Raises', 3, '10', 45),
    ]],

    // Strength
    'st_a' => ['Strength A', [
        $ex('Barbell Back Squat', 5, '5', 150), $ex('Barbell Bench Press', 5, '5', 150), $ex('Bent-over Barbell Row', 4, '6', 120),
        $ex('Front Plank', 3, '45s', 60),
    ]],
    'st_b' => ['Strength B', [
        $ex('Conventional Barbell Deadlift', 3, '5', 180), $ex('Overhead Barbell Military Press', 5, '5', 150), $ex('Lat Pulldown (Wide Grip)', 4, '8', 90),
        $ex('Hanging Leg Raises', 3, '10', 60),
    ]],
    'st_upper' => ['Upper strength', [
        $ex('Barbell Bench Press', 5, '5', 150), $ex('Bent-over Barbell Row', 5, '5', 120), $ex('Overhead Barbell Military Press', 3, '6', 120),
        $ex('Lat Pulldown (Wide Grip)', 3, '8', 90),
    ]],
    'st_lower' => ['Lower strength', [
        $ex('Barbell Back Squat', 5, '5', 180), $ex('Romanian Deadlift (RDL)', 3, '8', 120), $ex('Leg Press 45-Degree', 3, '10', 90),
        $ex('Front Plank', 3, '45s', 60),
    ]],
    'st_upper_2' => ['Upper volume', [
        $ex('Incline Dumbbell Press', 4, '8', 90), $ex('One-Arm Dumbbell Row', 4, '8 each arm', 90), $ex('Seated Dumbbell Shoulder Press', 3, '8', 90),
        $ex('Cable Face Pulls', 3, '15', 45),
    ]],
    'st_lower_2' => ['Deadlift day', [
        $ex('Conventional Barbell Deadlift', 3, '5', 180), $ex('Goblet Squat', 3, '10', 90), $ex('Lying Leg Curl', 3, '10', 60),
        $ex('Hanging Leg Raises', 3, '10', 60),
    ]],

    // Beginner (gym)
    'bg_a' => ['Full body A', [
        $ex('Goblet Squat', 3, '10', 75), $ex('Lat Pulldown (Wide Grip)', 3, '12', 60), $ex('Leg Press 45-Degree', 3, '12', 75),
        $ex('Seated Cable Row', 3, '12', 60), $ex('Front Plank', 3, '20s', 45),
    ]],
    'bg_b' => ['Full body B', [
        $ex('Step-ups', 3, '8 each leg', 60), $ex('Seated Dumbbell Shoulder Press', 3, '10', 75), $ex('One-Arm Dumbbell Row', 3, '10 each arm', 60),
        $ex('Glute Bridge', 3, '12', 45), $ex('Bird Dog', 3, '8 each side', 45),
    ]],
    'bg_c' => ['Full body C', [
        $ex('Leg Press 45-Degree', 3, '12', 75), $ex('Incline Dumbbell Press', 3, '10', 75), $ex('Lat Pulldown (Wide Grip)', 3, '12', 60),
        $ex('Lying Leg Curl', 3, '12', 60), $ex('Dead Bug', 3, '8 each side', 45),
    ]],
    'bg_cardio' => ['Walk & mobility', [
        $ex('Full Body Dynamic Mobility & Cat-Cow', 2, '10 cycles', 30), $ex('Incline Treadmill Power Walk', 1, '20 min', 0),
        $ex('Bird Dog', 2, '8 each side', 45), $ex('Side Plank', 2, '15s each side', 45),
    ]],

    // Women's fitness
    'wf_lower' => ['Lower body & glutes', [
        $ex('Goblet Squat', 3, '12', 60), $ex('Glute Bridge', 3, '15', 45), $ex('Reverse Lunge', 3, '10 each leg', 60),
        $ex('Lying Leg Curl', 3, '12', 60), $ex('Side Plank', 3, '20s each side', 45),
    ]],
    'wf_upper' => ['Upper body & core', [
        $ex('Lat Pulldown (Wide Grip)', 3, '12', 60), $ex('Seated Dumbbell Shoulder Press', 3, '10', 60), $ex('Seated Cable Row', 3, '12', 60),
        $ex('Knee Push-up', 3, '10', 60), $ex('Dead Bug', 3, '8 each side', 45),
    ]],
    'wf_full' => ['Full body', [
        $ex('Step-ups', 3, '10 each leg', 60), $ex('Romanian Deadlift (RDL)', 3, '12', 75), $ex('Incline Dumbbell Press', 3, '12', 60),
        $ex('Resistance Band Row', 3, '12', 45), $ex('Front Plank', 3, '30s', 45), $ex('Incline Treadmill Power Walk', 1, '15 min', 0),
    ]],
    'wf_cardio' => ['Cardio & core', [
        $ex('Brisk Walk', 1, '25 min', 0), $ex('Jumping Jacks', 3, '30s', 30), $ex('Bird Dog', 3, '10 each side', 45),
        $ex('Full Body Dynamic Mobility & Cat-Cow', 2, '10 cycles', 30),
    ]],

    // Senior 50+ (low impact, hold support where needed)
    'sr_a' => ['Strength & balance A', [
        $ex('Full Body Dynamic Mobility & Cat-Cow', 2, '10 cycles', 30), $ex('Chair Sit-to-Stand', 3, '8', 60), $ex('Wall Push-up', 3, '10', 60),
        $ex('Resistance Band Row', 3, '10', 60), $ex('Brisk Walk', 1, '15 min', 0),
    ]],
    'sr_b' => ['Strength & balance B', [
        $ex('Full Body Dynamic Mobility & Cat-Cow', 2, '10 cycles', 30), $ex('Glute Bridge', 3, '10', 60), $ex('Step-ups', 2, '8 each leg (hold support)', 60),
        $ex('Seated Dumbbell Shoulder Press', 2, '10 (light)', 60), $ex('Bird Dog', 2, '8 each side', 45),
    ]],
    'sr_walk' => ['Walk & stretch', [
        $ex('Brisk Walk', 1, '20 min', 0), $ex('Standing Calf Raises', 2, '12 (hold support)', 45),
        $ex('Full Body Dynamic Mobility & Cat-Cow', 2, '10 cycles', 30),
    ]],
    'sr_c' => ['Strength & balance C', [
        $ex('Chair Sit-to-Stand', 3, '10', 60), $ex('Wall Push-up', 3, '12', 60), $ex('Wall Sit', 2, '20s', 60),
        $ex('Dead Bug', 2, '6 each side', 45), $ex('Brisk Walk', 1, '10 min', 0),
    ]],
];

return [
    'exercises' => [
        ['name' => 'Bodyweight Squat', 'name_hi' => 'बॉडीवेट स्क्वाट', 'name_mr' => 'बॉडीवेट स्क्वॉट', 'category' => 'legs', 'target_muscle_group' => 'Thighs & Glutes', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Feet shoulder width apart. Sit back as if onto a chair, chest up, then stand up by pushing through your heels.', 'default_sets' => 3, 'default_reps' => '12', 'default_rest_seconds' => 60],
        ['name' => 'Glute Bridge', 'name_hi' => 'ग्लूट ब्रिज', 'name_mr' => 'ग्लूट ब्रिज', 'category' => 'legs', 'target_muscle_group' => 'Glutes & Hamstrings', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Lie on your back, knees bent. Squeeze your glutes and lift your hips until your body is in a straight line, then lower slowly.', 'default_sets' => 3, 'default_reps' => '15', 'default_rest_seconds' => 45],
        ['name' => 'Reverse Lunge', 'name_hi' => 'रिवर्स लंज', 'name_mr' => 'रिव्हर्स लंज', 'category' => 'legs', 'target_muscle_group' => 'Thighs & Glutes', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Step one foot back and lower until both knees are bent. Push through the front heel to return. Switch legs.', 'default_sets' => 3, 'default_reps' => '10 each leg', 'default_rest_seconds' => 60],
        ['name' => 'Wall Push-up', 'name_hi' => 'दीवार पुश-अप', 'name_mr' => 'भिंतीवर पुश-अप', 'category' => 'chest', 'target_muscle_group' => 'Chest & Arms', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Hands on a wall at shoulder height. Bend elbows to bring your chest close to the wall, then push back.', 'default_sets' => 3, 'default_reps' => '12', 'default_rest_seconds' => 45],
        ['name' => 'Knee Push-up', 'name_hi' => 'घुटनों पर पुश-अप', 'name_mr' => 'गुडघ्यांवर पुश-अप', 'category' => 'chest', 'target_muscle_group' => 'Chest & Triceps', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Push-up position with knees on the floor. Keep a straight line from head to knees while lowering and pushing up.', 'default_sets' => 3, 'default_reps' => '10', 'default_rest_seconds' => 60],
        ['name' => 'Chair Sit-to-Stand', 'name_hi' => 'कुर्सी से उठना-बैठना', 'name_mr' => 'खुर्चीवरून उठ-बस', 'category' => 'legs', 'target_muscle_group' => 'Thighs & Balance', 'equipment_required' => 'chair', 'difficulty_level' => 'beginner', 'instructions' => 'Sit on a steady chair. Stand up without using your hands if you can, then sit down slowly with control.', 'default_sets' => 3, 'default_reps' => '8', 'default_rest_seconds' => 60],
        ['name' => 'Brisk Walk', 'name_hi' => 'तेज़ चलना', 'name_mr' => 'जलद चालणे', 'category' => 'cardio', 'target_muscle_group' => 'Heart & Legs', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Walk fast enough that talking is possible but singing is hard. Swing your arms and keep a steady pace.', 'default_sets' => 1, 'default_reps' => '20 min', 'default_rest_seconds' => 0],
        ['name' => 'Jumping Jacks', 'name_hi' => 'जंपिंग जैक', 'name_mr' => 'जंपिंग जॅक', 'category' => 'cardio', 'target_muscle_group' => 'Full Body', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Jump feet out while raising arms overhead, then jump back. Step side to side instead if jumping hurts your knees.', 'default_sets' => 3, 'default_reps' => '30s', 'default_rest_seconds' => 30],
        ['name' => 'Mountain Climbers', 'name_hi' => 'माउंटेन क्लाइंबर', 'name_mr' => 'माउंटन क्लाइंबर', 'category' => 'core', 'target_muscle_group' => 'Core & Shoulders', 'equipment_required' => 'none', 'difficulty_level' => 'intermediate', 'instructions' => 'From a high plank, drive one knee to your chest then switch quickly. Keep hips low and steady.', 'default_sets' => 3, 'default_reps' => '30s', 'default_rest_seconds' => 45],
        ['name' => 'Goblet Squat', 'name_hi' => 'गॉब्लेट स्क्वाट', 'name_mr' => 'गॉब्लेट स्क्वॉट', 'category' => 'legs', 'target_muscle_group' => 'Thighs & Glutes', 'equipment_required' => 'dumbbell', 'difficulty_level' => 'beginner', 'instructions' => 'Hold one dumbbell at your chest. Squat down between your knees keeping elbows inside the knees, then stand up.', 'default_sets' => 3, 'default_reps' => '10', 'default_rest_seconds' => 75],
        ['name' => 'Bird Dog', 'name_hi' => 'बर्ड डॉग', 'name_mr' => 'बर्ड डॉग', 'category' => 'core', 'target_muscle_group' => 'Lower Back & Core', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'On hands and knees, stretch one arm forward and the opposite leg back. Hold for a second, return, switch sides.', 'default_sets' => 3, 'default_reps' => '10 each side', 'default_rest_seconds' => 45],
        ['name' => 'Step-ups', 'name_hi' => 'स्टेप-अप', 'name_mr' => 'स्टेप-अप', 'category' => 'legs', 'target_muscle_group' => 'Thighs & Glutes', 'equipment_required' => 'step', 'difficulty_level' => 'beginner', 'instructions' => 'Step onto a sturdy step or bench with one foot, stand tall, then step down slowly. Hold a rail if needed.', 'default_sets' => 3, 'default_reps' => '10 each leg', 'default_rest_seconds' => 60],
        ['name' => 'Resistance Band Row', 'name_hi' => 'बैंड रो', 'name_mr' => 'बँड रो', 'category' => 'back', 'target_muscle_group' => 'Upper Back', 'equipment_required' => 'band', 'difficulty_level' => 'beginner', 'instructions' => 'Anchor a band in front of you. Pull the handles to your waist, squeezing shoulder blades together, then release slowly.', 'default_sets' => 3, 'default_reps' => '12', 'default_rest_seconds' => 60],
        ['name' => 'One-Arm Dumbbell Row', 'name_hi' => 'वन-आर्म डम्बल रो', 'name_mr' => 'वन-आर्म डंबेल रो', 'category' => 'back', 'target_muscle_group' => 'Lats & Upper Back', 'equipment_required' => 'dumbbell', 'difficulty_level' => 'beginner', 'instructions' => 'One hand and knee on a bench, back flat. Pull the dumbbell to your hip, then lower with control.', 'default_sets' => 3, 'default_reps' => '10 each arm', 'default_rest_seconds' => 60],
        ['name' => 'Seated Dumbbell Shoulder Press', 'name_hi' => 'बैठकर डम्बल शोल्डर प्रेस', 'name_mr' => 'बसून डंबेल शोल्डर प्रेस', 'category' => 'shoulders', 'target_muscle_group' => 'Shoulders & Triceps', 'equipment_required' => 'dumbbell', 'difficulty_level' => 'beginner', 'instructions' => 'Sit tall with back support. Press dumbbells overhead without locking elbows, then lower to ear level.', 'default_sets' => 3, 'default_reps' => '10', 'default_rest_seconds' => 75],
        ['name' => 'Side Plank', 'name_hi' => 'साइड प्लैंक', 'name_mr' => 'साइड प्लँक', 'category' => 'core', 'target_muscle_group' => 'Obliques', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Lie on your side on one forearm. Lift your hips so your body is straight. Drop the bottom knee to make it easier.', 'default_sets' => 3, 'default_reps' => '20s each side', 'default_rest_seconds' => 45],
        ['name' => 'Skipping (Jump Rope)', 'name_hi' => 'रस्सी कूदना', 'name_mr' => 'दोरीच्या उड्या', 'category' => 'cardio', 'target_muscle_group' => 'Heart & Calves', 'equipment_required' => 'rope', 'difficulty_level' => 'intermediate', 'instructions' => 'Small, light jumps on the balls of your feet, turning the rope with your wrists.', 'default_sets' => 3, 'default_reps' => '60s', 'default_rest_seconds' => 45],
        ['name' => 'Wall Sit', 'name_hi' => 'वॉल सिट', 'name_mr' => 'वॉल सिट', 'category' => 'legs', 'target_muscle_group' => 'Thighs', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Back flat on a wall, slide down until knees are bent (not below 90°). Hold and breathe normally.', 'default_sets' => 3, 'default_reps' => '30s', 'default_rest_seconds' => 45],
        ['name' => 'Dead Bug', 'name_hi' => 'डेड बग', 'name_mr' => 'डेड बग', 'category' => 'core', 'target_muscle_group' => 'Deep Core', 'equipment_required' => 'none', 'difficulty_level' => 'beginner', 'instructions' => 'Lie on your back, arms up, knees at 90°. Lower opposite arm and leg slowly, keeping your lower back pressed down.', 'default_sets' => 3, 'default_reps' => '8 each side', 'default_rest_seconds' => 45],
    ],

    // New foods. Tags: veg | egg | non_veg, plus jain where it is made without onion, garlic or root vegetables.
    'foods' => [
        ['name' => 'Jowar Bhakri', 'name_hi' => 'ज्वार की भाकरी', 'name_mr' => 'ज्वारीची भाकरी', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 bhakri', 'calories' => 140, 'protein_g' => 4.2, 'carbs_g' => 29, 'fat_g' => 1.0, 'fiber_g' => 3.5, 'category' => 'grains', 'dietary_tags' => ['veg', 'jain', 'gluten_free', 'budget']],
        ['name' => 'Bajra Bhakri', 'name_hi' => 'बाजरे की रोटी', 'name_mr' => 'बाजरीची भाकरी', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 bhakri', 'calories' => 150, 'protein_g' => 4.5, 'carbs_g' => 27, 'fat_g' => 2.5, 'fiber_g' => 3.5, 'category' => 'grains', 'dietary_tags' => ['veg', 'jain', 'gluten_free', 'budget']],
        ['name' => 'Rava Upma', 'name_hi' => 'रवा उपमा', 'name_mr' => 'रव्याचा उपमा', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 bowl', 'calories' => 200, 'protein_g' => 5, 'carbs_g' => 30, 'fat_g' => 6.5, 'fiber_g' => 2, 'category' => 'grains', 'dietary_tags' => ['veg', 'budget']],
        ['name' => 'Idli', 'name_hi' => 'इडली', 'name_mr' => 'इडली', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 idli', 'calories' => 58, 'protein_g' => 2, 'carbs_g' => 12, 'fat_g' => 0.2, 'fiber_g' => 0.5, 'category' => 'grains', 'dietary_tags' => ['veg', 'jain', 'low_fat']],
        ['name' => 'Moong Dal Chilla', 'name_hi' => 'मूंग दाल चीला', 'name_mr' => 'मूग डाळ धिरडे', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 chilla', 'calories' => 120, 'protein_g' => 7, 'carbs_g' => 15, 'fat_g' => 3.5, 'fiber_g' => 2, 'category' => 'lentils_dal', 'dietary_tags' => ['veg', 'jain', 'high_protein']],
        ['name' => 'Moong Dal Khichdi', 'name_hi' => 'मूंग दाल खिचड़ी', 'name_mr' => 'मूग डाळ खिचडी', 'serving_size' => 200, 'serving_unit' => 'grams', 'household_unit' => '1 bowl', 'calories' => 240, 'protein_g' => 9, 'carbs_g' => 40, 'fat_g' => 5, 'fiber_g' => 3, 'category' => 'grains', 'dietary_tags' => ['veg', 'jain', 'easy_digest', 'budget']],
        ['name' => 'Chole (Chickpea Curry)', 'name_hi' => 'छोले', 'name_mr' => 'छोले', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 katori', 'calories' => 210, 'protein_g' => 9, 'carbs_g' => 27, 'fat_g' => 7, 'fiber_g' => 7, 'category' => 'lentils_dal', 'dietary_tags' => ['veg', 'high_fiber']],
        ['name' => 'Soya Chunks Sabzi', 'name_hi' => 'सोया चंक्स की सब्जी', 'name_mr' => 'सोया चंक्सची भाजी', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 katori', 'calories' => 180, 'protein_g' => 17, 'carbs_g' => 14, 'fat_g' => 6, 'fiber_g' => 4, 'category' => 'lentils_dal', 'dietary_tags' => ['veg', 'high_protein', 'budget']],
        ['name' => 'Mixed Veg Sabzi', 'name_hi' => 'मिक्स सब्जी', 'name_mr' => 'मिक्स भाजी', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 katori', 'calories' => 120, 'protein_g' => 3, 'carbs_g' => 12, 'fat_g' => 7, 'fiber_g' => 4, 'category' => 'vegetables', 'dietary_tags' => ['veg', 'budget']],
        ['name' => 'Lauki Sabzi (Jain style)', 'name_hi' => 'लौकी की सब्जी', 'name_mr' => 'दुधी भोपळ्याची भाजी', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 katori', 'calories' => 90, 'protein_g' => 2, 'carbs_g' => 9, 'fat_g' => 5, 'fiber_g' => 3, 'category' => 'vegetables', 'dietary_tags' => ['veg', 'jain', 'low_calorie', 'budget']],
        ['name' => 'Buttermilk (Chaas)', 'name_hi' => 'छाछ', 'name_mr' => 'ताक', 'serving_size' => 200, 'serving_unit' => 'ml', 'household_unit' => '1 glass', 'calories' => 40, 'protein_g' => 2.5, 'carbs_g' => 4, 'fat_g' => 1.2, 'fiber_g' => 0, 'category' => 'dairy', 'dietary_tags' => ['veg', 'jain', 'probiotic', 'budget']],
        ['name' => 'Roasted Chana', 'name_hi' => 'भुना चना', 'name_mr' => 'फुटाणे', 'serving_size' => 30, 'serving_unit' => 'grams', 'household_unit' => '1 small fistful', 'calories' => 110, 'protein_g' => 6.5, 'carbs_g' => 18, 'fat_g' => 1.8, 'fiber_g' => 5, 'category' => 'nuts_seeds', 'dietary_tags' => ['veg', 'jain', 'high_protein', 'budget']],
        ['name' => 'Sattu Drink', 'name_hi' => 'सत्तू का शरबत', 'name_mr' => 'सत्तू पेय', 'serving_size' => 30, 'serving_unit' => 'grams', 'household_unit' => '3 tbsp in 1 glass water', 'calories' => 120, 'protein_g' => 6.5, 'carbs_g' => 20, 'fat_g' => 2, 'fiber_g' => 5, 'category' => 'lentils_dal', 'dietary_tags' => ['veg', 'jain', 'high_protein', 'budget']],
        ['name' => 'Khaman Dhokla', 'name_hi' => 'खमण ढोकला', 'name_mr' => 'खमण ढोकळा', 'serving_size' => 100, 'serving_unit' => 'grams', 'household_unit' => '2 pieces', 'calories' => 160, 'protein_g' => 6, 'carbs_g' => 24, 'fat_g' => 4, 'fiber_g' => 2, 'category' => 'lentils_dal', 'dietary_tags' => ['veg', 'jain']],
        ['name' => 'Guava (Peru)', 'name_hi' => 'अमरूद', 'name_mr' => 'पेरू', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 medium', 'calories' => 70, 'protein_g' => 2.6, 'carbs_g' => 14, 'fat_g' => 1, 'fiber_g' => 5.4, 'category' => 'fruits', 'dietary_tags' => ['veg', 'jain', 'high_fiber', 'budget']],
        ['name' => 'Egg Bhurji', 'name_hi' => 'अंडा भुर्जी', 'name_mr' => 'अंडा भुर्जी', 'serving_size' => 1, 'serving_unit' => 'piece', 'household_unit' => '1 plate (2 eggs)', 'calories' => 200, 'protein_g' => 13, 'carbs_g' => 3, 'fat_g' => 15, 'fiber_g' => 0.5, 'category' => 'poultry_meat', 'dietary_tags' => ['non_veg', 'egg', 'high_protein']],
        ['name' => 'Fish Curry', 'name_hi' => 'मछली करी', 'name_mr' => 'माशाचे कालवण', 'serving_size' => 150, 'serving_unit' => 'grams', 'household_unit' => '1 katori', 'calories' => 190, 'protein_g' => 22, 'carbs_g' => 5, 'fat_g' => 9, 'fiber_g' => 0.5, 'category' => 'poultry_meat', 'dietary_tags' => ['non_veg', 'high_protein']],
    ],

    // Household units and extra tags for foods that already ship with the app.
    'food_updates' => [
        'Whole Wheat Roti / Chapati' => ['household_unit' => '1 roti', 'add_tags' => ['jain', 'budget']],
        'Cooked White Rice' => ['household_unit' => '1 katori (150 g)', 'add_tags' => ['jain', 'budget']],
        'Cooked Brown Rice' => ['household_unit' => '1 katori (150 g)', 'add_tags' => ['jain']],
        'Rolled Oats (Raw)' => ['household_unit' => '½ cup dry', 'add_tags' => ['jain']],
        'Kanda Poha (Savory Flattened Rice)' => ['household_unit' => '1 plate', 'add_tags' => ['budget']],
        'Low-Fat Cow Milk' => ['household_unit' => '1 glass', 'add_tags' => ['jain', 'budget']],
        'Fresh Curd / Dahi' => ['household_unit' => '1 small katori', 'add_tags' => ['jain', 'budget']],
        'Fresh Paneer (Cottage Cheese)' => ['household_unit' => '8–10 small cubes', 'add_tags' => ['jain']],
        'Low-Fat Paneer' => ['household_unit' => '8–10 small cubes', 'add_tags' => ['jain']],
        'Pure Desi Cow Ghee' => ['household_unit' => '1 tbsp', 'add_tags' => ['jain']],
        'Cooked Yellow Moong Dal' => ['household_unit' => '1 katori', 'add_tags' => ['jain', 'budget']],
        'Toor Dal Tadka' => ['household_unit' => '1 katori', 'add_tags' => ['budget']],
        'Boiled Chickpeas (Chana)' => ['household_unit' => '1 katori', 'add_tags' => ['jain', 'budget']],
        'Moong Sprouts (Raw)' => ['household_unit' => '1 small katori', 'add_tags' => ['budget']],
        'Boiled Rajma (Kidney Beans)' => ['household_unit' => '1 katori', 'add_tags' => ['jain']],
        'Whole Boiled Egg' => ['household_unit' => '1 egg', 'add_tags' => ['budget']],
        'Boiled Egg White' => ['household_unit' => '1 egg white', 'add_tags' => []],
        'Grilled Chicken Breast' => ['household_unit' => '1 palm-size piece', 'add_tags' => []],
        'Homestyle Chicken Curry' => ['household_unit' => '1 katori', 'add_tags' => []],
        'Banana (Medium)' => ['household_unit' => '1 banana', 'add_tags' => ['jain', 'budget']],
        'Apple (Medium)' => ['household_unit' => '1 apple', 'add_tags' => ['jain']],
        'Boiled Sweet Potato' => ['household_unit' => '1 medium', 'add_tags' => []],
        'Cucumber & Tomato Salad' => ['household_unit' => '1 plate', 'add_tags' => ['jain', 'budget']],
        'Raw Almonds (Badam)' => ['household_unit' => '12–14 almonds', 'add_tags' => ['jain']],
        'Roasted Peanuts' => ['household_unit' => '1 small fistful', 'add_tags' => ['jain', 'budget']],
        'Natural Peanut Butter' => ['household_unit' => '2 tbsp', 'add_tags' => ['jain']],
        'Whey Protein Isolate (1 Scoop)' => ['household_unit' => '1 scoop', 'add_tags' => []],
    ],

    'workout_blocks' => $blocks,

    // days: which weekdays train (1 = Monday). Other days are rest days.
    'workout_templates' => [
        ['slug' => 'sys-wk-fat-loss-3', 'title' => 'Fat Loss · 3 days', 'goal' => 'weight_loss', 'difficulty' => 'beginner', 'split_type' => 'Full Body', 'days' => [1 => 'fl_a', 3 => 'fl_b', 5 => 'fl_c'], 'description' => 'Strength plus cardio to burn fat while keeping muscle.'],
        ['slug' => 'sys-wk-fat-loss-4', 'title' => 'Fat Loss · 4 days', 'goal' => 'weight_loss', 'difficulty' => 'intermediate', 'split_type' => 'Upper / Lower + Cardio', 'days' => [1 => 'fl_a', 2 => 'fl_b', 4 => 'fl_c', 5 => 'fl_d'], 'description' => 'Four sessions a week with extra cardio and core work.'],
        ['slug' => 'sys-wk-gain-3', 'title' => 'Gain Weight · 3 days', 'goal' => 'muscle_hypertrophy', 'difficulty' => 'beginner', 'split_type' => 'Full Body', 'days' => [1 => 'gw_full_a', 3 => 'gw_full_b', 5 => 'gw_full_c'], 'description' => 'Big compound lifts three times a week to build size.'],
        ['slug' => 'sys-wk-gain-4', 'title' => 'Gain Weight · 4 days', 'goal' => 'muscle_hypertrophy', 'difficulty' => 'intermediate', 'split_type' => 'Upper / Lower', 'days' => [1 => 'gw_upper_a', 2 => 'gw_lower_a', 4 => 'gw_upper_b', 5 => 'gw_lower_b'], 'description' => 'Upper/lower split with more volume for muscle gain.'],
        ['slug' => 'sys-wk-strength-3', 'title' => 'Strength · 3 days', 'goal' => 'strength_training', 'difficulty' => 'intermediate', 'split_type' => 'A / B', 'days' => [1 => 'st_a', 3 => 'st_b', 5 => 'st_a'], 'description' => 'Heavy 5×5 lifts. Add a little weight each week with good form.'],
        ['slug' => 'sys-wk-strength-4', 'title' => 'Strength · 4 days', 'goal' => 'strength_training', 'difficulty' => 'intermediate', 'split_type' => 'Upper / Lower', 'days' => [1 => 'st_upper', 2 => 'st_lower', 4 => 'st_upper_2', 5 => 'st_lower_2'], 'description' => 'Upper/lower strength split built around the main lifts.'],
        ['slug' => 'sys-wk-beginner-3', 'title' => 'Beginner Gym · 3 days', 'goal' => 'beginner_fitness', 'difficulty' => 'beginner', 'split_type' => 'Full Body', 'days' => [1 => 'bg_a', 3 => 'bg_b', 5 => 'bg_c'], 'description' => 'Easy machines and dumbbells to learn the basics safely.'],
        ['slug' => 'sys-wk-beginner-4', 'title' => 'Beginner Gym · 4 days', 'goal' => 'beginner_fitness', 'difficulty' => 'beginner', 'split_type' => 'Full Body + Walk', 'days' => [1 => 'bg_a', 2 => 'bg_cardio', 4 => 'bg_b', 6 => 'bg_c'], 'description' => 'Three easy full-body days plus one walk and mobility day.'],
        ['slug' => 'sys-wk-women-3', 'title' => "Women's Fitness · 3 days", 'goal' => 'women_fitness', 'difficulty' => 'beginner', 'split_type' => 'Lower / Upper / Full', 'days' => [1 => 'wf_lower', 3 => 'wf_upper', 5 => 'wf_full'], 'description' => 'Toning and strength with extra glute and core work.'],
        ['slug' => 'sys-wk-women-4', 'title' => "Women's Fitness · 4 days", 'goal' => 'women_fitness', 'difficulty' => 'beginner', 'split_type' => 'Lower / Upper / Full + Cardio', 'days' => [1 => 'wf_lower', 2 => 'wf_upper', 4 => 'wf_full', 6 => 'wf_cardio'], 'description' => 'Three strength days plus one easy cardio day.'],
        ['slug' => 'sys-wk-senior-3', 'title' => 'Senior 50+ · 3 days', 'goal' => 'senior_fitness', 'difficulty' => 'beginner', 'split_type' => 'Full Body (low impact)', 'days' => [1 => 'sr_a', 3 => 'sr_b', 5 => 'sr_c'], 'description' => 'Gentle strength, balance and walking. Hold support when needed.'],
        ['slug' => 'sys-wk-senior-4', 'title' => 'Senior 50+ · 4 days', 'goal' => 'senior_fitness', 'difficulty' => 'beginner', 'split_type' => 'Full Body (low impact)', 'days' => [1 => 'sr_a', 2 => 'sr_walk', 4 => 'sr_b', 6 => 'sr_c'], 'description' => 'Low-impact strength and balance with a walking day.'],
        ['slug' => 'sys-wk-home-3', 'title' => 'Home Workout · 3 days', 'goal' => 'home_workout', 'difficulty' => 'beginner', 'split_type' => 'Full Body (no equipment)', 'days' => [1 => 'home_a', 3 => 'home_b', 5 => 'home_c'], 'description' => 'No gym needed. Only body weight and a resistance band.'],
        ['slug' => 'sys-wk-home-4', 'title' => 'Home Workout · 4 days', 'goal' => 'home_workout', 'difficulty' => 'beginner', 'split_type' => 'Full Body (no equipment)', 'days' => [1 => 'home_a', 2 => 'home_b', 4 => 'home_d', 5 => 'home_c'], 'description' => 'Four short home sessions with body weight.'],
    ],

    // Base (balanced) one-day menus. [food name, quantity in the food's serving unit].
    'diet_menus' => [
        'vegetarian' => [
            'regular' => [
                'breakfast' => [['Moong Dal Chilla', 2], ['Fresh Curd / Dahi', 100]],
                'mid_morning' => [['Apple (Medium)', 1], ['Raw Almonds (Badam)', 15]],
                'lunch' => [['Whole Wheat Roti / Chapati', 2], ['Toor Dal Tadka', 150], ['Mixed Veg Sabzi', 150], ['Cooked White Rice', 100], ['Cucumber & Tomato Salad', 100]],
                'evening' => [['Buttermilk (Chaas)', 200], ['Roasted Chana', 30]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Low-Fat Paneer', 100], ['Mixed Veg Sabzi', 150]],
            ],
            'budget' => [
                'breakfast' => [['Kanda Poha (Savory Flattened Rice)', 150], ['Roasted Peanuts', 20]],
                'mid_morning' => [['Banana (Medium)', 1]],
                'lunch' => [['Jowar Bhakri', 2], ['Toor Dal Tadka', 150], ['Mixed Veg Sabzi', 150], ['Cooked White Rice', 100]],
                'evening' => [['Buttermilk (Chaas)', 200], ['Roasted Chana', 30]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Soya Chunks Sabzi', 150], ['Cooked Yellow Moong Dal', 150]],
            ],
        ],
        'eggetarian' => [
            'regular' => [
                'breakfast' => [['Egg Bhurji', 1], ['Whole Wheat Roti / Chapati', 1], ['Low-Fat Cow Milk', 200]],
                'mid_morning' => [['Apple (Medium)', 1], ['Raw Almonds (Badam)', 15]],
                'lunch' => [['Whole Wheat Roti / Chapati', 2], ['Toor Dal Tadka', 150], ['Mixed Veg Sabzi', 150], ['Cucumber & Tomato Salad', 100], ['Fresh Curd / Dahi', 100]],
                'evening' => [['Whole Boiled Egg', 2], ['Buttermilk (Chaas)', 200]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Cooked Yellow Moong Dal', 150], ['Mixed Veg Sabzi', 150]],
            ],
            'budget' => [
                'breakfast' => [['Kanda Poha (Savory Flattened Rice)', 150], ['Whole Boiled Egg', 2]],
                'mid_morning' => [['Banana (Medium)', 1]],
                'lunch' => [['Jowar Bhakri', 2], ['Toor Dal Tadka', 150], ['Mixed Veg Sabzi', 150], ['Cooked White Rice', 100]],
                'evening' => [['Buttermilk (Chaas)', 200], ['Roasted Chana', 30]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Egg Bhurji', 1], ['Cooked Yellow Moong Dal', 150]],
            ],
        ],
        'non_vegetarian' => [
            'regular' => [
                'breakfast' => [['Rolled Oats (Raw)', 50], ['Low-Fat Cow Milk', 200], ['Whole Boiled Egg', 2]],
                'mid_morning' => [['Apple (Medium)', 1], ['Raw Almonds (Badam)', 15]],
                'lunch' => [['Whole Wheat Roti / Chapati', 2], ['Grilled Chicken Breast', 120], ['Cooked Yellow Moong Dal', 150], ['Cooked White Rice', 100], ['Cucumber & Tomato Salad', 100]],
                'evening' => [['Buttermilk (Chaas)', 200], ['Roasted Chana', 30]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Fish Curry', 150], ['Mixed Veg Sabzi', 150]],
            ],
            'budget' => [
                'breakfast' => [['Kanda Poha (Savory Flattened Rice)', 150], ['Whole Boiled Egg', 2]],
                'mid_morning' => [['Banana (Medium)', 1]],
                'lunch' => [['Jowar Bhakri', 1], ['Cooked White Rice', 150], ['Homestyle Chicken Curry', 150], ['Cucumber & Tomato Salad', 100]],
                'evening' => [['Buttermilk (Chaas)', 200], ['Roasted Peanuts', 20]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Egg Bhurji', 1], ['Mixed Veg Sabzi', 150]],
            ],
        ],
        'jain' => [
            'regular' => [
                'breakfast' => [['Moong Dal Chilla', 2], ['Fresh Curd / Dahi', 100]],
                'mid_morning' => [['Apple (Medium)', 1], ['Raw Almonds (Badam)', 15]],
                'lunch' => [['Whole Wheat Roti / Chapati', 2], ['Cooked Yellow Moong Dal', 150], ['Lauki Sabzi (Jain style)', 150], ['Cooked White Rice', 100], ['Cucumber & Tomato Salad', 100]],
                'evening' => [['Khaman Dhokla', 100], ['Buttermilk (Chaas)', 200]],
                'dinner' => [['Whole Wheat Roti / Chapati', 2], ['Low-Fat Paneer', 80], ['Lauki Sabzi (Jain style)', 150]],
            ],
            'budget' => [
                'breakfast' => [['Moong Dal Chilla', 2], ['Buttermilk (Chaas)', 200]],
                'mid_morning' => [['Banana (Medium)', 1]],
                'lunch' => [['Jowar Bhakri', 2], ['Cooked Yellow Moong Dal', 150], ['Lauki Sabzi (Jain style)', 150], ['Cooked White Rice', 100]],
                'evening' => [['Roasted Chana', 30], ['Buttermilk (Chaas)', 200]],
                'dinner' => [['Moong Dal Khichdi', 250], ['Fresh Curd / Dahi', 100]],
            ],
        ],
    ],

    'diet_slots' => [
        'breakfast' => ['08:00 AM', 'Breakfast'],
        'mid_morning' => ['11:00 AM', 'Mid-morning'],
        'lunch' => ['01:30 PM', 'Lunch'],
        'evening' => ['05:00 PM', 'Evening snack'],
        'dinner' => ['08:30 PM', 'Dinner'],
    ],
];
