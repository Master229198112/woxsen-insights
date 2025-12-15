'use client';
import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import Navbar from '@/components/layout/Navbar';
import SmartAutoRefresh from '@/components/admin/SmartAutoRefresh';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  CheckCircle,
  XCircle,
  Mail,
  Building,
  ChevronLeft,
  ChevronRight,
  Shield,
  UserCog
} from 'lucide-react';

// Skeleton loader component
const UserCardSkeleton = () => (
  <Card>
    <CardContent className="p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4 flex-1">
          <div className="w-12 h-12 bg-gray-200 rounded-full animate-pulse"></div>
          <div className="flex-1">
            <div className="h-6 bg-gray-200 rounded w-48 mb-2 animate-pulse"></div>
            <div className="h-4 bg-gray-200 rounded w-64 mb-1 animate-pulse"></div>
            <div className="h-3 bg-gray-200 rounded w-32 animate-pulse"></div>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
);

// Memoized User Card Component
const UserCard = memo(({ user, onAction, isLoading }) => {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full flex-shrink-0">
              <span className="text-lg font-semibold text-blue-600">
                {user.name.charAt(0).toUpperCase()}
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <h3 className="text-lg font-semibold text-gray-900 truncate">
                  {user.name}
                </h3>

                {/* Role Badge - NEW */}
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${user.role === 'admin'
                  ? 'bg-purple-100 text-purple-800'
                  : 'bg-blue-100 text-blue-800'
                  }`}>
                  {user.role === 'admin' ? (
                    <>
                      <Shield className="h-3 w-3 mr-1" />
                      Admin
                    </>
                  ) : (
                    <>
                      <UserCog className="h-3 w-3 mr-1" />
                      Staff
                    </>
                  )}
                </span>

                {/* Approval Status Badge */}
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${user.isApproved
                  ? 'bg-green-100 text-green-800'
                  : user.isRejected
                    ? 'bg-red-100 text-red-800'
                    : 'bg-yellow-100 text-yellow-800'
                  }`}>
                  {user.isApproved ? (
                    <>
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Approved
                    </>
                  ) : user.isRejected ? (
                    <>
                      <XCircle className="h-3 w-3 mr-1" />
                      Rejected
                    </>
                  ) : (
                    <>
                      <Clock className="h-3 w-3 mr-1" />
                      Pending
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                <div className="flex items-center">
                  <Mail className="h-4 w-4 mr-1 flex-shrink-0" />
                  <span className="truncate">{user.email}</span>
                </div>
                {user.department && (
                  <div className="flex items-center">
                    <Building className="h-4 w-4 mr-1 flex-shrink-0" />
                    <span className="truncate">{user.department}</span>
                  </div>
                )}
              </div>

              <div className="text-xs text-gray-500 mt-1">
                Registered: {new Date(user.createdAt).toLocaleDateString()}
              </div>
            </div>
          </div>

          {!user.isApproved && (
            <div className="flex space-x-2 ml-4 flex-shrink-0">
              <Button
                size="sm"
                onClick={() => onAction(user._id, true)}
                disabled={isLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-1" />
                    {user.isRejected ? 'Re-Approve' : 'Approve'}
                  </>
                )}
              </Button>

              {!user.isRejected && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction(user._id, false)}
                  disabled={isLoading}
                  className="border-red-200 text-red-600 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Reject
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
});

UserCard.displayName = 'UserCard';

// Pagination Component
const Pagination = memo(({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  const pages = [];
  const maxVisiblePages = 5;

  let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

  if (endPage - startPage < maxVisiblePages - 1) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <div className="flex items-center justify-center space-x-2 mt-6">
      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      {startPage > 1 && (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(1)}
          >
            1
          </Button>
          {startPage > 2 && <span className="text-gray-500">...</span>}
        </>
      )}

      {pages.map(page => (
        <Button
          key={page}
          variant={currentPage === page ? 'default' : 'outline'}
          size="sm"
          onClick={() => onPageChange(page)}
        >
          {page}
        </Button>
      ))}

      {endPage < totalPages && (
        <>
          {endPage < totalPages - 1 && <span className="text-gray-500">...</span>}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(totalPages)}
          >
            {totalPages}
          </Button>
        </>
      )}

      <Button
        variant="outline"
        size="sm"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
});

Pagination.displayName = 'Pagination';

export default function AdminUsers() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]); // For stats calculation
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [actionLoading, setActionLoading] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    if (status === 'loading') return;

    if (!session || session.user.role !== 'admin') {
      router.push('/');
      return;
    }

    fetchUsers();
  }, [session, status, filter, router]);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const fetchUsers = async () => {
    try {
      setLoading(true);

      // Fetch all users for stats (always)
      const allUsersResponse = await fetch(`/api/admin/users?status=all`);
      const allUsersData = await allUsersResponse.json();

      if (allUsersResponse.ok) {
        setAllUsers(allUsersData.users);
      }

      // Fetch filtered users for display
      const response = await fetch(`/api/admin/users?status=${filter}`);
      const data = await response.json();

      if (response.ok) {
        setUsers(data.users);
      }
    } catch (error) {
      console.error('Fetch users error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Memoized filtered users - calculated from allUsers for accurate stats
  const pendingUsers = useMemo(() => allUsers.filter(user => !user.isApproved && !user.isRejected), [allUsers]);
  const approvedUsers = useMemo(() => allUsers.filter(user => user.isApproved), [allUsers]);
  const rejectedUsers = useMemo(() => allUsers.filter(user => user.isRejected), [allUsers]);
  const adminUsers = useMemo(() => allUsers.filter(user => user.role === 'admin'), [allUsers]);

  // Memoized paginated users - from filtered display users
  const paginatedUsers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return users.slice(startIndex, endIndex);
  }, [users, currentPage, itemsPerPage]);

  // Calculate total pages
  const totalPages = useMemo(() => Math.ceil(users.length / itemsPerPage), [users.length, itemsPerPage]);

  // Memoized action handler
  const handleUserAction = useCallback(async (userId, approved) => {
    try {
      setActionLoading(prev => ({ ...prev, [userId]: true }));

      let response;

      if (approved) {
        // Approve user - PATCH request
        response = await fetch(`/api/admin/users/${userId}/approve`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ approved: true }),
        });
      } else {
        // Reject user - PATCH request (marks as rejected, doesn't delete)
        if (!confirm('Are you sure you want to reject this user? They will be moved to the Rejected Users section.')) {
          setActionLoading(prev => ({ ...prev, [userId]: false }));
          return;
        }

        response = await fetch(`/api/admin/users/${userId}/reject`, {
          method: 'PATCH',
        });
      }

      if (response.ok) {
        const data = await response.json();
        console.log(data.message);
        // Refresh users list
        fetchUsers();
      } else {
        const errorData = await response.json();
        console.error('Failed to update user:', errorData.error);
        alert(`Error: ${errorData.error || 'Failed to process request'}`);
      }
    } catch (error) {
      console.error('User action error:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setActionLoading(prev => ({ ...prev, [userId]: false }));
    }
  }, []);

  // Memoized page change handler
  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (status === 'loading') {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p>Loading...</p>
      </div>
    </div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">User Management</h1>
              <p className="text-gray-600">Manage user registrations and approvals</p>
            </div>

            {/* Smart Auto-Refresh for User Management - DISABLED */}
            <SmartAutoRefresh
              onRefresh={fetchUsers}
              defaultInterval={180000} // 3 minutes
              enabled={false} // DISABLED to prevent excessive API calls
              showStatus={true}
              showControls={true}
            />
          </div>
        </div>

        {/* Stats Cards - Now using allUsers for accurate counts */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Clock className="h-8 w-8 text-yellow-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Pending Approval</p>
                  <p className="text-2xl font-bold text-gray-900">{pendingUsers.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <UserCheck className="h-8 w-8 text-green-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Approved Users</p>
                  <p className="text-2xl font-bold text-gray-900">{approvedUsers.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Users className="h-8 w-8 text-blue-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Users</p>
                  <p className="text-2xl font-bold text-gray-900">{allUsers.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Tabs - Added Rejected Users filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          <Button
            variant={filter === 'pending' ? 'default' : 'outline'}
            onClick={() => setFilter('pending')}
          >
            Pending ({pendingUsers.length})
          </Button>
          <Button
            variant={filter === 'approved' ? 'default' : 'outline'}
            onClick={() => setFilter('approved')}
          >
            Approved ({approvedUsers.length})
          </Button>
          <Button
            variant={filter === 'rejected' ? 'default' : 'outline'}
            onClick={() => setFilter('rejected')}
            className={filter === 'rejected' ? 'bg-red-600 hover:bg-red-700' : 'border-red-200 text-red-600 hover:bg-red-50'}
          >
            <XCircle className="h-4 w-4 mr-1" />
            Rejected Users ({rejectedUsers.length})
          </Button>
          <Button
            variant={filter === 'admins' ? 'default' : 'outline'}
            onClick={() => setFilter('admins')}
            className={filter === 'admins' ? 'bg-purple-600 hover:bg-purple-700' : 'border-purple-200 text-purple-600 hover:bg-purple-50'}
          >
            <Shield className="h-4 w-4 mr-1" />
            Admins Only ({adminUsers.length})
          </Button>
          <Button
            variant={filter === 'all' ? 'default' : 'outline'}
            onClick={() => setFilter('all')}
          >
            All Users ({allUsers.length})
          </Button>
        </div>

        {/* Users List */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4">
            {[...Array(5)].map((_, index) => (
              <UserCardSkeleton key={index} />
            ))}
          </div>
        ) : users.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No users found for this filter</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4">
              {paginatedUsers.map((user) => (
                <UserCard
                  key={user._id}
                  user={user}
                  onAction={handleUserAction}
                  isLoading={actionLoading[user._id]}
                />
              ))}
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />

            {/* Results info */}
            <div className="text-center text-sm text-gray-600 mt-4">
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, users.length)} of {users.length} users
            </div>
          </>
        )}
      </div>
    </div>
  );
}
