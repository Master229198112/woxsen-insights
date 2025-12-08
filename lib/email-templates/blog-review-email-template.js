/**
 * Email template for daily blog review notifications to department admins
 */

export function generateBlogReviewEmailTemplate({ admin, blogs, department }) {
  const baseUrl = process.env.NEXTAUTH_URL || 'https://sobinsights.aircwou.in';
  const blogCount = blogs.length;
  const pluralSuffix = blogCount > 1 ? 's' : '';

  // Generate blog list HTML
  const blogListHtml = blogs.map((blog, index) => {
    const submittedDate = new Date(blog.createdAt).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const reviewUrl = `${baseUrl}/admin/blogs`;

    return `
      <div style="background: #2c3e50; padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 5px solid #3498db; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);">
        <div style="margin-bottom: 15px;">
          <h3 style="margin: 0; font-size: 20px; color: #ffffff; font-weight: 700; line-height: 1.4;">
            ${index + 1}. ${blog.title}
          </h3>
        </div>
        
        <div style="margin-bottom: 15px;">
          <p style="margin: 0 0 10px 0; color: #ecf0f1; font-size: 15px;">
            <strong style="color: #3498db;">Author:</strong> ${blog.author.name}
          </p>
          <p style="margin: 0 0 10px 0; color: #ecf0f1; font-size: 15px;">
            <strong style="color: #3498db;">Category:</strong> <span style="background: #34495e; padding: 4px 12px; border-radius: 5px; font-size: 13px; color: #ffffff; font-weight: 600;">${blog.category}</span>
          </p>
          <p style="margin: 0; color: #bdc3c7; font-size: 14px;">
            <strong style="color: #3498db;">Submitted:</strong> ${submittedDate}
          </p>
        </div>
        
        ${blog.excerpt ? `
          <p style="margin: 15px 0; color: #d5d8dc; font-size: 15px; line-height: 1.6; font-style: italic; border-left: 3px solid #3498db; padding-left: 15px;">
            ${blog.excerpt.substring(0, 150)}${blog.excerpt.length > 150 ? '...' : ''}
          </p>
        ` : ''}
        
        <a href="${reviewUrl}" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #3498db 0%, #2980b9 100%); color: white; text-decoration: none; border-radius: 6px; font-weight: 700; font-size: 15px; margin-top: 10px; box-shadow: 0 2px 4px rgba(52, 152, 219, 0.3);">
          Review This Blog →
        </a>
      </div>
    `;
  }).join('');

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Pending Blog Reviews</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #000000;">
      <div style="max-width: 650px; margin: 0 auto; background-color: #1a1a1a;">
        
        <!-- Header with Woxsen Logo Area -->
        <div style="background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%); padding: 40px 20px; text-align: center;">
          <div style="background-color: white; display: inline-block; padding: 15px 25px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #e74c3c; font-size: 24px; font-weight: 700;">WOXSEN UNIVERSITY</h2>
          </div>
          <h1 style="margin: 15px 0 0 0; color: white; font-size: 32px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px;">
            SCHOOL OF BUSINESS INSIGHTS
          </h1>
          <p style="margin: 15px 0 0 0; color: rgba(255, 255, 255, 0.9); font-size: 18px; font-weight: 500;">
            📝 Pending Blog Review${pluralSuffix} - ${department}
          </p>
        </div>
        
        <!-- Content -->
        <div style="padding: 40px 30px; background-color: #1a1a1a;">
          
          <!-- Greeting -->
          <p style="font-size: 18px; color: #ffffff; margin-bottom: 25px; font-weight: 500;">
            Dear ${admin.name},
          </p>
          
          <!-- Summary Box -->
          <div style="background: linear-gradient(135deg, #3498db 0%, #2980b9 100%); padding: 20px; border-radius: 10px; margin-bottom: 30px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);">
            <p style="margin: 0; color: white; font-size: 16px; line-height: 1.6;">
              <strong style="font-size: 18px;">📊 Summary:</strong><br/>
              You have <strong style="font-size: 20px;">${blogCount}</strong> pending blog${pluralSuffix} from the <strong>${department}</strong> department awaiting your review.
            </p>
          </div>
          
          <!-- Blog List Header -->
          <div style="margin-bottom: 25px;">
            <h2 style="font-size: 24px; color: #ffffff; margin: 0; font-weight: 700; border-bottom: 3px solid #3498db; padding-bottom: 10px;">
              Blog${pluralSuffix} Pending Review:
            </h2>
          </div>
          
          <!-- Blog List -->
          <div style="margin-bottom: 30px;">
            ${blogListHtml}
          </div>
          
          <!-- Action Button -->
          <div style="text-align: center; margin: 40px 0;">
            <a href="${baseUrl}/admin/blogs" style="display: inline-block; padding: 16px 40px; background: linear-gradient(135deg, #3498db 0%, #2980b9 100%); color: white; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 18px; box-shadow: 0 4px 12px rgba(52, 152, 219, 0.4); text-transform: uppercase; letter-spacing: 0.5px;">
              Go to Admin Dashboard
            </a>
          </div>
          
          <!-- Tip Box -->
          <div style="background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%); padding: 20px; border-radius: 10px; margin-top: 30px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);">
            <p style="margin: 0; color: white; font-size: 15px; line-height: 1.6;">
              <strong style="font-size: 16px;">💡 Tip:</strong> Please review these blogs at your earliest convenience to maintain content quality and timely publication.
            </p>
          </div>
          
        </div>
        
        <!-- Footer -->
        <div style="background: #0d0d0d; padding: 30px 20px; text-align: center; border-top: 2px solid #2c3e50;">
          <p style="margin: 0 0 10px 0; color: #999999; font-size: 14px;">
            This is an automated notification from Woxsen Insights
          </p>
          <p style="margin: 0 0 15px 0; color: #666666; font-size: 13px;">
            © ${new Date().getFullYear()} Woxsen University. All rights reserved.
          </p>
          <p style="margin: 0;">
            <a href="${baseUrl}" style="color: #3498db; text-decoration: none; font-size: 14px; font-weight: 600;">Visit Woxsen Insights</a>
          </p>
        </div>
        
      </div>
    </body>
    </html>
  `;

  // Generate plain text version
  const text = `
Pending Blog Review${pluralSuffix} - ${department}

Dear ${admin.name},

You have ${blogCount} pending blog${pluralSuffix} from the ${department} department awaiting your review.

${blogs.map((blog, index) => `
${index + 1}. ${blog.title}
   Author: ${blog.author.name}
   Category: ${blog.category}
   Submitted: ${new Date(blog.createdAt).toLocaleDateString('en-IN')}
   ${blog.excerpt ? `\n   ${blog.excerpt.substring(0, 150)}${blog.excerpt.length > 150 ? '...' : ''}` : ''}
   
   Review: ${baseUrl}/admin/blogs
`).join('\n')}

Go to Admin Dashboard: ${baseUrl}/admin/blogs

---
This is an automated notification from Woxsen Insights
© ${new Date().getFullYear()} Woxsen University. All rights reserved.
Visit: ${baseUrl}
  `.trim();

  return { html, text };
}

export default generateBlogReviewEmailTemplate;
