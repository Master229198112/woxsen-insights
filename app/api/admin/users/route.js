import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { authOptions } from '@/lib/auth-config';

// GET /api/admin/users - Get all users (admin only)
export async function GET(request) {
  try {
    console.log('🔍 Admin users API called');

    // Pass authOptions to getServerSession
    const session = await getServerSession(authOptions);
    console.log('👤 Session:', session?.user?.email, 'Role:', session?.user?.role);

    if (!session || session.user.role !== 'admin') {
      console.log('❌ Unauthorized access attempt');
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 401 }
      );
    }

    console.log('🗄️ Connecting to database...');
    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status'); // approved, pending, rejected, admins, all
    console.log('📊 Filter status:', status);

    let filter = {};
    if (status === 'pending') {
      filter.isApproved = false;
      filter.isRejected = { $ne: true }; // Not rejected
    } else if (status === 'approved') {
      filter.isApproved = true;
    } else if (status === 'rejected') {
      filter.isRejected = true;
    } else if (status === 'admins') {
      filter.role = 'admin';
    }

    console.log('🔍 Query filter:', filter);

    // Optimized query with lean() and field selection
    const users = await User.find(filter)
      .select('name email role department isApproved isRejected createdAt') // Added isRejected field
      .sort({ createdAt: -1 })
      .lean(); // Convert to plain JavaScript objects for better performance

    console.log('👥 Found users:', users.length);

    // Add cache headers for better performance
    const response = NextResponse.json({ users });
    response.headers.set('Cache-Control', 'private, max-age=60, stale-while-revalidate=30');

    return response;

  } catch (error) {
    console.error('❌ Get users error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}
