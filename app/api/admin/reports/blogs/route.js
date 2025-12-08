import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import connectDB from '@/lib/mongodb';
import Blog from '@/models/Blog';
import { authOptions } from '@/lib/auth-config';
import * as XLSX from 'xlsx';

/**
 * Blog Report Generation API
 * Generates Excel reports with blog details and department statistics
 */
export async function GET(request) {
    try {
        // Verify admin access
        const session = await getServerSession(authOptions);

        if (!session || session.user.role !== 'admin') {
            return NextResponse.json(
                { error: 'Unauthorized - Admin access required' },
                { status: 401 }
            );
        }

        await connectDB();

        const { searchParams } = new URL(request.url);
        const type = searchParams.get('type'); // weekly, monthly, yearly
        const month = searchParams.get('month'); // 1-12
        const year = searchParams.get('year'); // YYYY
        const statsOnly = searchParams.get('statsOnly'); // true/false

        // Calculate date range based on report type
        let startDate, endDate;

        if (type === 'weekly') {
            endDate = new Date();
            startDate = new Date(endDate);
            startDate.setDate(startDate.getDate() - 7);
        } else if (type === 'monthly') {
            const monthNum = parseInt(month);
            const yearNum = parseInt(year);
            startDate = new Date(yearNum, monthNum - 1, 1);
            endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);
        } else if (type === 'yearly') {
            const yearNum = parseInt(year);
            startDate = new Date(yearNum, 0, 1);
            endDate = new Date(yearNum, 11, 31, 23, 59, 59, 999);
        } else {
            return NextResponse.json(
                { error: 'Invalid report type' },
                { status: 400 }
            );
        }

        // Fetch blogs within date range
        const blogs = await Blog.find({
            createdAt: { $gte: startDate, $lte: endDate }
        })
            .populate('author', 'name department')
            .select('title category status publishedAt createdAt slug author')
            .sort({ createdAt: -1 })
            .lean();

        // If only stats requested, return stats
        if (statsOnly === 'true') {
            const stats = {
                total: blogs.length,
                published: blogs.filter(b => b.status === 'published').length,
                draft: blogs.filter(b => b.status !== 'published').length
            };

            return NextResponse.json({ stats });
        }

        // Generate Excel file
        const baseUrl = process.env.NEXTAUTH_URL || 'https://sobinsights.aircwou.in';

        // Sheet 1: Blog Details
        const blogDetailsData = blogs.map(blog => ({
            'Author Name': blog.author?.name || 'Unknown',
            'Department': blog.author?.department || 'N/A',
            'Blog Title': blog.title,
            'Published Date': blog.publishedAt
                ? new Date(blog.publishedAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                })
                : new Date(blog.createdAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                }),
            'Category': blog.category,
            'Status': blog.status === 'published' ? 'Published' : 'Draft',
            'Link': `${baseUrl}/blog/${blog.slug}`
        }));

        const ws1 = XLSX.utils.json_to_sheet(blogDetailsData);

        // Set column widths
        ws1['!cols'] = [
            { wch: 25 }, // Author Name
            { wch: 30 }, // Department
            { wch: 50 }, // Blog Title
            { wch: 20 }, // Published Date
            { wch: 20 }, // Category
            { wch: 12 }, // Status
            { wch: 60 }  // Link
        ];

        // Sheet 2: Department Statistics
        const departmentStats = {};

        blogs.forEach(blog => {
            const dept = blog.author?.department || 'Unknown';

            if (!departmentStats[dept]) {
                departmentStats[dept] = {
                    total: 0,
                    published: 0,
                    draft: 0
                };
            }

            departmentStats[dept].total++;

            if (blog.status === 'published') {
                departmentStats[dept].published++;
            } else {
                departmentStats[dept].draft++;
            }
        });

        // Convert to array for Excel
        const statsData = Object.entries(departmentStats)
            .map(([dept, stats]) => ({
                'Department': dept,
                'Total Blogs': stats.total,
                'Published': stats.published,
                'Draft': stats.draft,
                'Published %': `${Math.round((stats.published / stats.total) * 100)}%`
            }))
            .sort((a, b) => b['Total Blogs'] - a['Total Blogs']); // Sort by total blogs

        // Add totals row
        const totalPublished = blogs.filter(b => b.status === 'published').length;
        const totalDraft = blogs.filter(b => b.status !== 'published').length;

        statsData.push({
            'Department': 'TOTAL',
            'Total Blogs': blogs.length,
            'Published': totalPublished,
            'Draft': totalDraft,
            'Published %': blogs.length > 0
                ? `${Math.round((totalPublished / blogs.length) * 100)}%`
                : '0%'
        });

        const ws2 = XLSX.utils.json_to_sheet(statsData);

        // Set column widths for stats sheet
        ws2['!cols'] = [
            { wch: 35 }, // Department
            { wch: 15 }, // Total Blogs
            { wch: 15 }, // Published
            { wch: 15 }, // Draft
            { wch: 15 }  // Published %
        ];

        // Create workbook
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws1, 'Blog Details');
        XLSX.utils.book_append_sheet(wb, ws2, 'Department Statistics');

        // Generate buffer
        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

        // Generate filename
        let filename = 'blog-report';
        if (type === 'weekly') {
            filename += '-weekly';
        } else if (type === 'monthly') {
            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            filename += `-${monthNames[parseInt(month) - 1]}-${year}`;
        } else {
            filename += `-${year}`;
        }
        filename += `-${Date.now()}.xlsx`;

        // Return Excel file
        return new Response(buffer, {
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition': `attachment; filename="${filename}"`
            }
        });

    } catch (error) {
        console.error('Error generating report:', error);
        return NextResponse.json(
            { error: 'Internal server error', details: error.message },
            { status: 500 }
        );
    }
}
