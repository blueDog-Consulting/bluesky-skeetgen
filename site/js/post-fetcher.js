// Post fetcher module for Bluesky API integration
class PostFetcher {
    constructor() {
        this.currentPosts = [];
        this.currentPage = 0;
        this.postsPerPage = 5;
        this.init();
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        const fetchPostsBtn = document.getElementById('fetch-posts-btn');
        const postUrlInput = document.getElementById('post-url');
        const prevPageBtn = document.getElementById('prev-page');
        const nextPageBtn = document.getElementById('next-page');

        if (fetchPostsBtn) {
            fetchPostsBtn.addEventListener('click', () => {
                this.fetchPosts();
            });
        }

        if (postUrlInput) {
            postUrlInput.addEventListener('input', () => {
                // Debounce the URL input to avoid too many API calls
                clearTimeout(this.urlDebounceTimer);
                this.urlDebounceTimer = setTimeout(() => {
                    this.handleDirectUrl();
                }, 1000); // Wait 1 second after user stops typing
            });
        }

        const includeParent = document.getElementById('include-parent');
        if (includeParent) {
            includeParent.addEventListener('change', () => {
                if (this.directPost) {
                    this.populateExistingPostPreview(this.directPost);
                }
            });
        }

        if (prevPageBtn) {
            prevPageBtn.addEventListener('click', () => {
                this.previousPage();
            });
        }

        if (nextPageBtn) {
            nextPageBtn.addEventListener('click', () => {
                this.nextPage();
            });
        }
    }

        async fetchPosts() {
        const handleInput = document.getElementById('social-handle');
        const handle = handleInput?.value?.trim();

        if (!handle) {
            this.showError('Please enter a Bluesky handle');
            return;
        }

        // Clean the handle (remove @ if present)
        const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;

        try {
            this.showLoading('Fetching posts...');

            // Call the real Bluesky API via our worker
            const response = await fetch(`/api/posts?handle=${encodeURIComponent(cleanHandle)}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();

            if (data.error) {
                throw new Error(data.error);
            }

            if (!data.posts || data.posts.length === 0) {
                this.showError('No posts found for this handle');
                return;
            }

            this.currentPosts = data.posts;
            this.currentPage = 0;
            this.displayPosts();

            this.showSuccess(`Found ${data.posts.length} posts from @${cleanHandle}`);

        } catch (error) {
            console.error('Error fetching posts:', error);
            this.showError(`Failed to fetch posts: ${error.message}`);
        }
    }

    async simulateFetchPosts(handle) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Generate sample posts for demonstration
        const samplePosts = [
            {
                id: '1',
                text: `Just testing out this awesome Bluesky Post Image Generator! 🚀 #bluesky #generator`,
                author: handle,
                timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
                likes: Math.floor(Math.random() * 50) + 10,
                reposts: Math.floor(Math.random() * 20) + 2,
                replies: Math.floor(Math.random() * 10) + 1
            },
            {
                id: '2',
                text: `This tool is amazing for creating realistic post mockups. Perfect for marketing! 📱`,
                author: handle,
                timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
                likes: Math.floor(Math.random() * 100) + 20,
                reposts: Math.floor(Math.random() * 30) + 5,
                replies: Math.floor(Math.random() * 15) + 2
            },
            {
                id: '3',
                text: `Can't believe how easy it is to generate Bluesky post images. Game changer! ✨`,
                author: handle,
                timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
                likes: Math.floor(Math.random() * 75) + 15,
                reposts: Math.floor(Math.random() * 25) + 3,
                replies: Math.floor(Math.random() * 12) + 1
            },
            {
                id: '4',
                text: `Testing the new image generation feature. The results look so realistic! 🎨`,
                author: handle,
                timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
                likes: Math.floor(Math.random() * 60) + 12,
                reposts: Math.floor(Math.random() * 18) + 2,
                replies: Math.floor(Math.random() * 8) + 1
            },
            {
                id: '5',
                text: `This is exactly what I needed for my social media marketing. Thank you! 🙏`,
                author: handle,
                timestamp: new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString(),
                likes: Math.floor(Math.random() * 80) + 18,
                reposts: Math.floor(Math.random() * 22) + 4,
                replies: Math.floor(Math.random() * 11) + 2
            }
        ];

        return samplePosts;
    }

    displayPosts() {
        const postSelection = document.getElementById('post-selection');
        const postsList = document.getElementById('posts-list');
        const pageInfo = document.getElementById('page-info');
        const prevPageBtn = document.getElementById('prev-page');
        const nextPageBtn = document.getElementById('next-page');

        if (!postSelection || !postsList) return;

        // Show the post selection section
        postSelection.classList.remove('hidden');

        // Calculate pagination
        const startIndex = this.currentPage * this.postsPerPage;
        const endIndex = startIndex + this.postsPerPage;
        const currentPosts = this.currentPosts.slice(startIndex, endIndex);
        const totalPages = Math.ceil(this.currentPosts.length / this.postsPerPage);

        // Update page info
        if (pageInfo) {
            pageInfo.textContent = `${this.currentPage + 1} of ${totalPages}`;
        }

        // Update navigation buttons
        if (prevPageBtn) {
            prevPageBtn.disabled = this.currentPage === 0;
        }
        if (nextPageBtn) {
            nextPageBtn.disabled = this.currentPage >= totalPages - 1;
        }

        // Clear and populate posts list
        postsList.innerHTML = '';

        currentPosts.forEach(post => {
            const postElement = this.createPostElement(post);
            postsList.appendChild(postElement);
        });
    }

        createPostElement(post) {
        const div = document.createElement('button');
        div.type = 'button';
        div.className = 'block w-full text-left p-3 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors';

        const timestamp = this.formatTimestamp(post.timestamp);
        const truncatedText = post.text.length > 100 ? post.text.substring(0, 100) + '...' : post.text;

        // Add post type indicators
        let postTypeIndicator = '';
        if (post.isRepost) {
            postTypeIndicator = '<span class="text-blue-700 dark:text-blue-400 text-xs">🔄 Repost</span>';
        } else if (post.isReply) {
            postTypeIndicator = '<span class="text-green-700 dark:text-green-400 text-xs">💬 Reply</span>';
        }

        div.innerHTML = `
            <span class="flex items-start justify-between mb-2">
                <span class="text-sm text-gray-900 dark:text-white flex-1">${window.postGenerator.escapeHtml(truncatedText)}</span>
                ${postTypeIndicator}
            </span>
            <span class="flex justify-between items-center text-xs text-gray-600 dark:text-gray-300">
                <span>${timestamp}</span>
                <span class="flex space-x-3">
                    <span><span aria-hidden="true">❤️</span><span class="sr-only">Likes:</span> ${post.likes}</span>
                    <span><span aria-hidden="true">🔄</span><span class="sr-only">Reposts:</span> ${post.reposts}</span>
                    <span><span aria-hidden="true">💬</span><span class="sr-only">Replies:</span> ${post.replies}</span>
                </span>
            </span>
        `;

        div.addEventListener('click', () => {
            this.selectPost(post);
        });

        return div;
    }

    selectPost(post) {
        // For the existing post workflow, we need to populate the preview directly
        // since we don't have form fields in that section
        this.setDirectPost(null);
        this.populateExistingPostPreview(post);

        // Show the export section
        const existingPostExport = document.getElementById('existing-post-export');
        if (existingPostExport) {
            existingPostExport.classList.remove('hidden');
        }

        this.showSuccess('Post selected! You can now export the image.');
    }

    // Convert an API post into the data the post generator renders
    toPostData(post, { includeParent = false } = {}) {
        // A repost shows the reposter on top and the original author inside
        const shown = post.repostedBy || post;

        const postData = {
            postType: post.isRepost ? 'repost' : post.isReply ? 'reply' : 'post',
            ...this.toCardData(post),
            displayName: shown.author || 'Unknown User',
            handle: `@${shown.handle || 'unknown.bsky.social'}`,
            avatar: shown.avatar || null, // Use null instead of empty string to trigger fallback
            reposts: post.reposts || 0,
            likes: post.likes || 0,
            replies: post.replies || 0,
            replyToHandle: post.parent ? `@${post.parent.handle}` : '',
            parent: includeParent && post.parent ? this.toCardData(post.parent) : null
        };

        if (post.isRepost) {
            postData.originalDisplayName = post.author;
            postData.originalHandle = `@${post.handle}`;
            postData.originalAvatar = post.avatar || null;
        }

        return postData;
    }

    // Author, text, first image and local date/time of one post
    toCardData(post) {
        const posted = new Date(post.timestamp || Date.now());
        const pad = n => String(n).padStart(2, '0');

        return {
            displayName: post.author || 'Unknown User',
            handle: `@${post.handle || 'unknown.bsky.social'}`,
            avatar: post.avatar || null,
            content: post.text || '',
            postImage: post.images?.[0] || '',
            date: `${posted.getFullYear()}-${pad(posted.getMonth() + 1)}-${pad(posted.getDate())}`,
            time: posted.toTimeString().split(' ')[0]
        };
    }

    // Offer the parent-post option only for a reply loaded from a direct URL
    setDirectPost(post) {
        this.directPost = post;
        const option = document.getElementById('include-parent-option');
        if (!option) return;

        option.classList.toggle('hidden', !post?.isReply);
        const checkbox = document.getElementById('include-parent');
        checkbox.disabled = !post?.parent;
        checkbox.checked = Boolean(post?.parent);
        document.getElementById('include-parent-unavailable')
            .classList.toggle('hidden', Boolean(post?.parent));
    }

    populateExistingPostPreview(post) {
        const includeParent = post === this.directPost &&
            Boolean(document.getElementById('include-parent')?.checked);
        const postData = this.toPostData(post, { includeParent });

        // Store the current post data for theme updates
        this.currentPostData = postData;

                // Update the preview with this data
        if (window.postGenerator) {
            const previewHTML = window.postGenerator.generatePreview(postData);

            const previewElement = document.getElementById('post-preview');
            if (previewElement) {
                previewElement.innerHTML = previewHTML;

                // Apply the current export theme to the preview
                const exportTheme = document.querySelector('input[name="export-theme-existing"]:checked')?.value || 'light';
                previewElement.classList.remove('dark', 'light');
                previewElement.classList.add(exportTheme);

                // Force the theme to be applied
                setTimeout(() => {
                    previewElement.classList.remove('dark', 'light');
                    previewElement.classList.add(exportTheme);
                }, 10);
            }
        }
    }

    async handleDirectUrl() {
        const urlInput = document.getElementById('post-url');
        const url = urlInput?.value?.trim();

        if (url && url.includes('bsky.app')) {
            try {
                this.showLoading('Fetching post...');

                // Call the real Bluesky API via our worker
                const response = await fetch(`/api/post?url=${encodeURIComponent(url)}`);

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();

                if (data.error) {
                    throw new Error(data.error);
                }

                // Populate the preview with the fetched post
                this.setDirectPost(data);
                this.populateExistingPostPreview(data);

                // Show the export section
                const existingPostExport = document.getElementById('existing-post-export');
                if (existingPostExport) {
                    existingPostExport.classList.remove('hidden');
                }

                this.showSuccess('Post loaded successfully!');

            } catch (error) {
                console.error('Error fetching post:', error);
                this.showError(`Failed to fetch post: ${error.message}`);
            }
        }
    }

    previousPage() {
        if (this.currentPage > 0) {
            this.currentPage--;
            this.displayPosts();
        }
    }

    nextPage() {
        const totalPages = Math.ceil(this.currentPosts.length / this.postsPerPage);
        if (this.currentPage < totalPages - 1) {
            this.currentPage++;
            this.displayPosts();
        }
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const day = date.getDate();
        const month = date.toLocaleDateString('en-US', { month: 'long' });
        const year = date.getFullYear();
        const timeStr = date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
        return `${day} ${month} ${year} at ${timeStr}`;
    }

    showLoading(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg z-50';
        notification.textContent = message;
        document.getElementById('status-region').appendChild(notification);

        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 2000);
    }

    showSuccess(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-green-700 text-white px-4 py-2 rounded-md shadow-lg z-50';
        notification.textContent = message;
        document.getElementById('status-region').appendChild(notification);

        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    showError(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-red-600 text-white px-4 py-2 rounded-md shadow-lg z-50';
        notification.textContent = message;
        document.getElementById('alert-region').appendChild(notification);

        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }
}

// Initialize post fetcher when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.postFetcher = new PostFetcher();
});