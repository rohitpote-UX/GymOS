<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStaff
{
    /**
     * Reject member accounts from staff-only API routes.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user || $user->role === User::ROLE_MEMBER) {
            return response()->json([
                'code' => 'forbidden',
                'message' => 'This area is only available to gym staff.',
            ], 403);
        }

        return $next($request);
    }
}
