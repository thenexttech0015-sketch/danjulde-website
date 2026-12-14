const BLOG_SUPABASE_URL = 'https://iorezlnnzfppdjbissgz.supabase.co';
const BLOG_SUPABASE_KEY = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';

async function loadPublishedBlogPosts() {
  const status = document.querySelector('#blog-load-status');
  const postsContainer = document.querySelector('#published-blog-posts');
  try {
    const query = new URLSearchParams({
      select: 'title,body,created_at',
      status: 'eq.published',
      order: 'created_at.desc'
    });
    const response = await fetch(`${BLOG_SUPABASE_URL}/rest/v1/blog_posts?${query}`, {
      headers: {
        apikey: BLOG_SUPABASE_KEY,
        Authorization: `Bearer ${BLOG_SUPABASE_KEY}`,
        Accept: 'application/json'
      }
    });
    if (!response.ok) throw new Error(`Could not load blog posts (${response.status}).`);
    const posts = await response.json();
    postsContainer.replaceChildren();
    for (const post of posts) {
      const card = document.createElement('article');
      card.className = 'listing-card';
      const body = document.createElement('div');
      body.className = 'listing-copy';
      const title = document.createElement('h2');
      title.textContent = post.title;
      const date = document.createElement('small');
      date.textContent = new Date(post.created_at).toLocaleDateString();
      const content = document.createElement('p');
      content.textContent = post.body;
      body.append(title, date, content);
      card.append(body);
      postsContainer.append(card);
    }
    status.textContent = posts.length ? '' : 'There are no published posts yet.';
  } catch (error) {
    status.textContent = error.message;
    status.dataset.error = 'true';
    console.error('Unable to load public blog posts:', error);
  }
}

loadPublishedBlogPosts();
