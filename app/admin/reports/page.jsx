'use client';
import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Navbar from '@/components/layout/Navbar';
import { FileText, Download, Calendar, TrendingUp, BarChart3, Mail } from 'lucide-react';

export default function ReportManagement() {
    const { data: session, status } = useSession();
    const router = useRouter();

    const [reportType, setReportType] = useState('weekly');
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState(null);
    const [emailAddress, setEmailAddress] = useState('');
    const [sendingEmail, setSendingEmail] = useState(false);

    // Redirect if not admin
    if (status === 'loading') {
        return <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
                <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p>Loading...</p>
            </div>
        </div>;
    }

    if (!session || session.user.role !== 'admin') {
        router.push('/');
        return null;
    }

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 10 }, (_, i) => currentYear - i);

    const handleGenerateReport = async () => {
        try {
            setLoading(true);

            // Build query parameters
            const params = new URLSearchParams({
                type: reportType,
                ...(reportType === 'monthly' && { month: selectedMonth, year: selectedYear }),
                ...(reportType === 'yearly' && { year: selectedYear })
            });

            const response = await fetch(`/api/admin/reports/blogs?${params}`);

            if (!response.ok) {
                throw new Error('Failed to generate report');
            }

            // Get the blob
            const blob = await response.blob();

            // Create download link
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;

            // Generate filename
            let filename = 'blog-report';
            if (reportType === 'weekly') {
                filename += '-weekly';
            } else if (reportType === 'monthly') {
                filename += `-${months[selectedMonth - 1]}-${selectedYear}`;
            } else {
                filename += `-${selectedYear}`;
            }
            filename += `.xlsx`;

            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

            // Fetch stats for preview
            fetchStats();

        } catch (error) {
            console.error('Error generating report:', error);
            alert('Failed to generate report. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            const params = new URLSearchParams({
                type: reportType,
                ...(reportType === 'monthly' && { month: selectedMonth, year: selectedYear }),
                ...(reportType === 'yearly' && { year: selectedYear }),
                statsOnly: 'true'
            });

            const response = await fetch(`/api/admin/reports/blogs?${params}`);
            const data = await response.json();

            if (data.stats) {
                setStats(data.stats);
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const handleSendEmail = async () => {
        // Validate email
        if (!emailAddress || !emailAddress.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
            alert('Please enter a valid email address');
            return;
        }

        try {
            setSendingEmail(true);

            const requestBody = {
                email: emailAddress,
                type: reportType,
                ...(reportType === 'monthly' && { month: selectedMonth, year: selectedYear }),
                ...(reportType === 'yearly' && { year: selectedYear })
            };

            const response = await fetch('/api/admin/reports/blogs/send-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to send email');
            }

            alert(`✅ Report sent successfully to ${emailAddress}!\n\nStats:\n• Total: ${data.stats.total}\n• Published: ${data.stats.published}\n• Draft: ${data.stats.draft}`);
            setEmailAddress(''); // Clear email field

        } catch (error) {
            console.error('Error sending email:', error);
            alert(`Failed to send email: ${error.message}`);
        } finally {
            setSendingEmail(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <Navbar />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center">
                        <FileText className="mr-3 h-8 w-8 text-blue-600" />
                        Report Management
                    </h1>
                    <p className="text-gray-600">Generate and download blog reports in Excel format</p>
                </div>

                {/* Main Card */}
                <Card className="mb-6">
                    <CardHeader>
                        <CardTitle>Generate Blog Report</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">

                        {/* Report Type Selection */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-3">
                                Select Report Type
                            </label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                                {/* Weekly */}
                                <button
                                    onClick={() => setReportType('weekly')}
                                    className={`p-4 border-2 rounded-lg transition-all ${reportType === 'weekly'
                                        ? 'border-blue-600 bg-blue-50'
                                        : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <Calendar className={`h-6 w-6 mx-auto mb-2 ${reportType === 'weekly' ? 'text-blue-600' : 'text-gray-400'
                                        }`} />
                                    <div className="font-semibold text-gray-900">Weekly Report</div>
                                    <div className="text-xs text-gray-500 mt-1">Last 7 days</div>
                                </button>

                                {/* Monthly */}
                                <button
                                    onClick={() => setReportType('monthly')}
                                    className={`p-4 border-2 rounded-lg transition-all ${reportType === 'monthly'
                                        ? 'border-blue-600 bg-blue-50'
                                        : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <TrendingUp className={`h-6 w-6 mx-auto mb-2 ${reportType === 'monthly' ? 'text-blue-600' : 'text-gray-400'
                                        }`} />
                                    <div className="font-semibold text-gray-900">Monthly Report</div>
                                    <div className="text-xs text-gray-500 mt-1">Select month</div>
                                </button>

                                {/* Yearly */}
                                <button
                                    onClick={() => setReportType('yearly')}
                                    className={`p-4 border-2 rounded-lg transition-all ${reportType === 'yearly'
                                        ? 'border-blue-600 bg-blue-50'
                                        : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <BarChart3 className={`h-6 w-6 mx-auto mb-2 ${reportType === 'yearly' ? 'text-blue-600' : 'text-gray-400'
                                        }`} />
                                    <div className="font-semibold text-gray-900">Yearly Report</div>
                                    <div className="text-xs text-gray-500 mt-1">Select year</div>
                                </button>
                            </div>
                        </div>

                        {/* Date Selection */}
                        {reportType === 'monthly' && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Month
                                    </label>
                                    <select
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        {months.map((month, index) => (
                                            <option key={month} value={index + 1}>
                                                {month}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Year
                                    </label>
                                    <select
                                        value={selectedYear}
                                        onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        {years.map(year => (
                                            <option key={year} value={year}>
                                                {year}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                        {reportType === 'yearly' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Year
                                </label>
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    {years.map(year => (
                                        <option key={year} value={year}>
                                            {year}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Generate Button */}
                        <div className="pt-4">
                            <Button
                                onClick={handleGenerateReport}
                                disabled={loading}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3"
                                size="lg"
                            >
                                {loading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                        Generating Report...
                                    </>
                                ) : (
                                    <>
                                        <Download className="mr-2 h-5 w-5" />
                                        Generate & Download Report
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Divider */}
                        <div className="flex items-center gap-4 py-4">
                            <div className="flex-1 border-t border-gray-300"></div>
                            <span className="text-sm text-gray-500 font-medium">OR</span>
                            <div className="flex-1 border-t border-gray-300"></div>
                        </div>

                        {/* Email Section */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-3">
                                Send Report via Email
                            </label>
                            <div className="flex gap-3">
                                <input
                                    type="email"
                                    value={emailAddress}
                                    onChange={(e) => setEmailAddress(e.target.value)}
                                    placeholder="Enter email address"
                                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    disabled={sendingEmail}
                                />
                                <Button
                                    onClick={handleSendEmail}
                                    disabled={sendingEmail || !emailAddress}
                                    className="bg-green-600 hover:bg-green-700 text-white font-semibold px-6"
                                    size="lg"
                                >
                                    {sendingEmail ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Sending...
                                        </>
                                    ) : (
                                        <>
                                            <Mail className="mr-2 h-5 w-5" />
                                            Send Email
                                        </>
                                    )}
                                </Button>
                            </div>
                            <p className="mt-2 text-xs text-gray-500">
                                The Excel report will be sent as an email attachment to the specified address.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Stats Preview */}
                {stats && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Report Preview</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-3 gap-4">
                                <div className="text-center p-4 bg-blue-50 rounded-lg">
                                    <div className="text-3xl font-bold text-blue-600">{stats.total}</div>
                                    <div className="text-sm text-gray-600 mt-1">Total Blogs</div>
                                </div>
                                <div className="text-center p-4 bg-green-50 rounded-lg">
                                    <div className="text-3xl font-bold text-green-600">{stats.published}</div>
                                    <div className="text-sm text-gray-600 mt-1">Published</div>
                                </div>
                                <div className="text-center p-4 bg-yellow-50 rounded-lg">
                                    <div className="text-3xl font-bold text-yellow-600">{stats.draft}</div>
                                    <div className="text-sm text-gray-600 mt-1">Draft</div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Info Card */}
                <Card className="mt-6 bg-blue-50 border-blue-200">
                    <CardContent className="pt-6">
                        <div className="flex items-start">
                            <FileText className="h-5 w-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                            <div>
                                <h3 className="font-semibold text-blue-900 mb-2">Report Contents</h3>
                                <ul className="text-sm text-blue-800 space-y-1">
                                    <li>• <strong>Sheet 1:</strong> Blog details (Author, Department, Title, Date, Category, Status, Link)</li>
                                    <li>• <strong>Sheet 2:</strong> Department-wise statistics (Total, Published, Draft counts)</li>
                                </ul>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
