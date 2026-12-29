<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function markAsRead(Request $request)
    {
        $request->validate([
            'notification_id' => 'required|integer',
        ]);

        $user = auth()->user();
        $isSuperAdmin = ((int) ($user?->role_id ?? 0) === 1)
            || (optional($user?->role)->name && strtolower(trim($user->role->name)) === 'super-admin');

        $query = Notification::where('id', $request->notification_id)
            ->where('user_id', auth()->id());

        if (!$isSuperAdmin) {
            if (empty($user?->depot_id)) {
                return response()->json(['error' => 'Unauthorized or not found'], 403);
            }
            $query->where('depot_id', (int) $user->depot_id);
        }

        $notification = $query->first();

        if (!$notification) {
            return response()->json(['error' => 'Unauthorized or not found'], 403);
        }

        $notification->update(['is_read' => true]);

        return response()->json(['success' => true, 'message' => 'Notification dismissed']);
    }
}
