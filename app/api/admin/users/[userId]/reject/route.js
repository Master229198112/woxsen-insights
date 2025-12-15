import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { authOptions } from '@/lib/auth-config';

/**
 * PATCH endpoint to reject a user (mark as rejected, not delete)
 */
export async function PATCH(request, { params }) {
    try {
        const session = await getServerSession(authOptions);

        if (!session || session.user.role !== 'admin') {
            return NextResponse.json(
                { error: 'Unauthorized - Admin access required' },
                { status: 401 }
            );
        }

        await connectDB();

        const { userId } = params;

        // Mark user as rejected (not approved, and explicitly rejected)
        const user = await User.findByIdAndUpdate(
            userId,
            {
                isApproved: false,
                isRejected: true
            },
            { new: true }
        ).select('-password');

        if (!user) {
            return NextResponse.json(
                { error: 'User not found' },
                { status: 404 }
            );
        }

        console.log(`❌ User rejected:`, user.email);

        return NextResponse.json({
            message: 'User rejected successfully',
            user: {
                _id: user._id,
                email: user.email,
                name: user.name,
                isRejected: user.isRejected
            }
        });

    } catch (error) {
        console.error('Reject user error:', error);
        return NextResponse.json(
            { error: 'Internal server error', details: error.message },
            { status: 500 }
        );
    }
}
