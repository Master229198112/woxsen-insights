import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import connectDB from '@/lib/mongodb';
import Blog from '@/models/Blog';
import { authOptions } from '@/lib/auth-config';
import * as XLSX from 'xlsx';
import emailService from '@/lib/office365-email-service';

/**
 * Send Blog Report via Email API
 * Generates Excel report and sends it as email attachment
 */
export async function POST(request) {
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

        const body = await request.json();
        const { email, type, month, year } = body;

        // Validate email
        if (!email || !email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
            return NextResponse.json(
                { error: 'Invalid email address' },
                { status: 400 }
            );
        }

        // Validate report type
        if (!['weekly', 'monthly', 'yearly'].includes(type)) {
            return NextResponse.json(
                { error: 'Invalid report type' },
                { status: 400 }
            );
        }

        console.log(`📧 Generating ${type} report to send to ${email}`);

        // Calculate date range based on report type
        let startDate, endDate, periodText;

        if (type === 'weekly') {
            endDate = new Date();
            startDate = new Date(endDate);
            startDate.setDate(startDate.getDate() - 7);
            periodText = `Last 7 days (${startDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})`;
        } else if (type === 'monthly') {
            const monthNum = parseInt(month);
            const yearNum = parseInt(year);
            startDate = new Date(yearNum, monthNum - 1, 1);
            endDate = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);
            const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
            periodText = `${monthNames[monthNum - 1]} ${yearNum}`;
        } else if (type === 'yearly') {
            const yearNum = parseInt(year);
            startDate = new Date(yearNum, 0, 1);
            endDate = new Date(yearNum, 11, 31, 23, 59, 59, 999);
            periodText = `Year ${yearNum}`;
        }

        // Fetch blogs within date range
        const blogs = await Blog.find({
            createdAt: { $gte: startDate, $lte: endDate }
        })
            .populate('author', 'name department')
            .select('title category status publishedAt createdAt slug author')
            .sort({ createdAt: -1 })
            .lean();

        console.log(`📊 Found ${blogs.length} blogs for ${type} report`);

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
            .sort((a, b) => b['Total Blogs'] - a['Total Blogs']);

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
        filename += `.xlsx`;

        console.log(`📎 Generated Excel file: ${filename} (${(buffer.length / 1024).toFixed(2)} KB)`);

        // Prepare email
        const reportTypeText = type.charAt(0).toUpperCase() + type.slice(1);
        const subject = `Blog Report - ${reportTypeText} - ${periodText}`;

        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #000000; color: #ffffff;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; color: white;">
                    <h1 style="margin: 0; font-size: 28px;">📊 Blog Report</h1>
                    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Woxsen Insights</p>
                </div>
                
                <div style="padding: 30px; background: #000000;">
                    <p style="font-size: 16px; margin-bottom: 20px; color: #ffffff;">Hello,</p>
                    
                    <p style="font-size: 14px; line-height: 1.6; color: #cccccc;">
                        Please find attached the blog report you requested. The Excel file contains comprehensive data about blog posts for the specified period.
                    </p>
                    
                    <div style="background: #1a1a1a; border-left: 4px solid #667eea; padding: 20px; margin: 20px 0; border-radius: 4px;">
                        <h3 style="margin-top: 0; color: #667eea; font-size: 16px;">📋 Report Details</h3>
                        <table style="width: 100%; font-size: 14px; line-height: 1.8;">
                            <tr>
                                <td style="color: #999999;"><strong>Type:</strong></td>
                                <td style="color: #ffffff;">${reportTypeText} Report</td>
                            </tr>
                            <tr>
                                <td style="color: #999999;"><strong>Period:</strong></td>
                                <td style="color: #ffffff;">${periodText}</td>
                            </tr>
                            <tr>
                                <td style="color: #999999;"><strong>Total Blogs:</strong></td>
                                <td style="color: #ffffff;">${blogs.length}</td>
                            </tr>
                            <tr>
                                <td style="color: #999999;"><strong>Published:</strong></td>
                                <td style="color: #10b981;">${totalPublished}</td>
                            </tr>
                            <tr>
                                <td style="color: #999999;"><strong>Draft:</strong></td>
                                <td style="color: #f59e0b;">${totalDraft}</td>
                            </tr>
                        </table>
                    </div>
                    
                    <div style="background: #1a1a2e; border: 1px solid #667eea; padding: 15px; border-radius: 4px; margin: 20px 0;">
                        <p style="margin: 0; font-size: 13px; color: #8b9dc3;">
                            <strong style="color: #667eea;">📎 Attachment:</strong> <span style="color: #ffffff;">${filename}</span>
                        </p>
                    </div>
                    
                    <div style="background: #1a1a1a; padding: 20px; border-radius: 4px; margin: 20px 0; border: 1px solid #333333;">
                        <h4 style="margin-top: 0; color: #ffffff; font-size: 14px;">📄 Report Contents:</h4>
                        <ul style="margin: 10px 0; padding-left: 20px; font-size: 13px; line-height: 1.8; color: #cccccc;">
                            <li><strong style="color: #ffffff;">Sheet 1 - Blog Details:</strong> Complete list with author, department, title, date, category, status, and public link</li>
                            <li><strong style="color: #ffffff;">Sheet 2 - Department Statistics:</strong> Department-wise breakdown with totals and percentages</li>
                        </ul>
                    </div>
                    
                    <p style="font-size: 13px; color: #999999; margin-top: 30px;">
                        If you have any questions about this report, please reply to this email.
                    </p>
                    
                    <p style="font-size: 13px; color: #999999; margin-top: 20px;">
                        Best regards,<br>
                        <strong style="color: #ffffff;">Woxsen Insights Team</strong>
                    </p>
                </div>
                
                <div style="background: #0a0a0a; padding: 20px; text-align: center; color: #666666; font-size: 12px; border-top: 1px solid #333333;">
                    <p style="margin: 0; color: #888888;">© ${new Date().getFullYear()} Woxsen University. All rights reserved.</p>
                    <p style="margin: 10px 0 0 0; color: #666666;">Sent from sobinsights@woxsen.edu.in</p>
                </div>
            </div>
        `;

        // Send email with attachment
        const attachments = [{
            filename: filename,
            content: buffer,
            contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }];

        console.log(`📧 Sending email to ${email}...`);

        await emailService.sendEmail({
            to: email,
            subject,
            html,
            attachments
        });

        console.log(`✅ Report sent successfully to ${email}`);

        return NextResponse.json({
            success: true,
            message: `Report sent successfully to ${email}`,
            stats: {
                total: blogs.length,
                published: totalPublished,
                draft: totalDraft
            }
        });

    } catch (error) {
        console.error('Error sending report email:', error);
        return NextResponse.json(
            {
                error: 'Failed to send report email',
                details: error.message,
                ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
            },
            { status: 500 }
        );
    }
}
