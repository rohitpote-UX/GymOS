<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePermission
{
    /**
     * Allow the request if the authenticated user holds ANY of the listed permissions.
     */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'code' => 'forbidden',
                'message' => 'You do not have permission to perform this action.',
            ], 403);
        }

        $allowed = [];
        foreach ($permissions as $group) {
            foreach (explode('|', $group) as $perm) {
                $perm = trim($perm);
                if ($perm !== '') {
                    $allowed[] = $perm;
                }
            }
        }

        foreach ($allowed as $perm) {
            if ($user->hasPermission($perm)) {
                return $next($request);
            }
        }

        return response()->json([
            'code' => 'forbidden',
            'message' => 'You do not have permission to perform this action.',
        ], 403);
    }
}
