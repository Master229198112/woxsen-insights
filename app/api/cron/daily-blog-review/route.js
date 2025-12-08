import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Blog from '@/models/Blog';
import User from '@/models/User';
import emailService from '@/lib/email-service';
import generateBlogReviewEmailTemplate from '@/lib/email-templates/blog-review-email-template';

/**
 * Daily Blog Review Notification Cron Job
 * Runs every day at 10:00 AM IST (4:30 AM UTC)
 * Sends pending blog notifications to department admins
 */
export async function GET(request) {
    const startTime = Date.now();

    try {
        console.log('🔔 [CRON] Daily blog review notification started');

        // Verify cron secret for security
        const { searchParams } = new URL(request.url);
        const secret = searchParams.get('secret');

        if (secret !== process.env.CRON_SECRET) {
            console.log('❌ [CRON] Unauthorized access attempt');
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            );
        }

        // Connect to database
        await connectDB();
        console.log('✅ [CRON] Database connected');

        // Fetch all pending blogs with author details
        const pendingBlogs = await Blog.find({ status: 'pending' })
            .populate('author', 'name email department')
            .select('title excerpt category createdAt author')
            .sort({ createdAt: -1 })
            .lean();

        console.log(`📊 [CRON] Found ${pendingBlogs.length} pending blogs`);

        if (pendingBlogs.length === 0) {
            console.log('✅ [CRON] No pending blogs, no emails to send');
            return NextResponse.json({
                success: true,
                message: 'No pending blogs found',
                stats: {
                    pendingBlogs: 0,
                    emailsSent: 0,
                    duration: Date.now() - startTime
                }
            });
        }

        // Group blogs by department
        const blogsByDepartment = {};

        pendingBlogs.forEach(blog => {
            // Get department from author, default to "admins" if not set
            const department = blog.author?.department || 'admins';

            if (!blogsByDepartment[department]) {
                blogsByDepartment[department] = [];
            }

            blogsByDepartment[department].push(blog);
        });

        console.log(`📂 [CRON] Blogs grouped into ${Object.keys(blogsByDepartment).length} departments:`,
            Object.keys(blogsByDepartment).map(dept => `${dept} (${blogsByDepartment[dept].length})`).join(', ')
        );

        // Send emails to department admins
        const emailResults = {
            successful: 0,
            failed: 0,
            errors: [],
            details: []
        };

        for (const [department, blogs] of Object.entries(blogsByDepartment)) {
            console.log(`\n🔍 [CRON] Processing department: ${department} (${blogs.length} blogs)`);

            // Find admins for this department (case-insensitive)
            let admins = await User.find({
                role: 'admin',
                department: { $regex: new RegExp(`^${department}$`, 'i') }, // Case-insensitive match
                isApproved: true
            })
                .select('name email department')
                .lean();

            console.log(`👥 [CRON] Found ${admins.length} admin(s) for ${department}`);

            // If no admins found for specific department, fall back to "admins" department
            if (admins.length === 0 && department.toLowerCase() !== 'admins') {
                console.log(`⚠️ [CRON] No admins found for ${department}, falling back to "admins" department`);

                admins = await User.find({
                    role: 'admin',
                    department: { $regex: new RegExp('^admins$', 'i') }, // Case-insensitive "admins"
                    isApproved: true
                })
                    .select('name email department')
                    .lean();

                console.log(`👥 [CRON] Found ${admins.length} fallback admin(s) in "admins" department`);
            }

            if (admins.length === 0) {
                console.log(`❌ [CRON] No admins found for department: ${department} (even after fallback)`);
                emailResults.errors.push({
                    department,
                    blogCount: blogs.length,
                    error: 'No admins found for this department or fallback admins department'
                });
                continue;
            }

            // Send email to each admin
            for (const admin of admins) {
                try {
                    console.log(`📧 [CRON] Sending email to ${admin.name} (${admin.email})`);

                    // Generate email template
                    const { html, text } = generateBlogReviewEmailTemplate({
                        admin,
                        blogs,
                        department
                    });

                    // Send email using the same service as newsletter
                    await emailService.sendEmail({
                        to: admin.email,
                        subject: `[Woxsen Insights] ${blogs.length} Pending Blog${blogs.length > 1 ? 's' : ''} for Review - ${department}`,
                        html,
                        text
                    });

                    emailResults.successful++;
                    emailResults.details.push({
                        admin: admin.name,
                        email: admin.email,
                        department,
                        blogCount: blogs.length,
                        status: 'sent'
                    });

                    console.log(`✅ [CRON] Email sent successfully to ${admin.name}`);

                    // Small delay to respect email rate limits
                    await new Promise(resolve => setTimeout(resolve, 500));

                } catch (error) {
                    console.error(`❌ [CRON] Failed to send email to ${admin.name}:`, error);
                    emailResults.failed++;
                    emailResults.errors.push({
                        admin: admin.name,
                        email: admin.email,
                        department,
                        error: error.message
                    });
                }
            }
        }

        const duration = Date.now() - startTime;

        console.log(`\n📊 [CRON] Summary:`);
        console.log(`   - Pending blogs: ${pendingBlogs.length}`);
        console.log(`   - Departments: ${Object.keys(blogsByDepartment).length}`);
        console.log(`   - Emails sent: ${emailResults.successful}`);
        console.log(`   - Emails failed: ${emailResults.failed}`);
        console.log(`   - Duration: ${duration}ms`);
        console.log(`✅ [CRON] Daily blog review notification completed\n`);

        return NextResponse.json({
            success: true,
            message: 'Blog review notifications sent successfully',
            stats: {
                pendingBlogs: pendingBlogs.length,
                departments: Object.keys(blogsByDepartment).length,
                emailsSent: emailResults.successful,
                emailsFailed: emailResults.failed,
                duration
            },
            details: emailResults.details,
            errors: emailResults.errors.length > 0 ? emailResults.errors : undefined
        });

    } catch (error) {
        console.error('❌ [CRON] Fatal error in daily blog review notification:', error);

        return NextResponse.json({
            success: false,
            error: 'Internal server error',
            message: error.message,
            duration: Date.now() - startTime
        }, { status: 500 });
    }
}
