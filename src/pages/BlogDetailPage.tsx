import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { blogService } from "../services/api";
import type { BlogPost } from "../types";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { Button } from "../components/atoms/Button";

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    setIsLoading(true);
    setError(null);
    blogService
      .getPostBySlug(slug)
      .then((data) => {
        setPost(data);
      })
      .catch((err) => {
        setError(err.message || "Không tìm thấy bài viết này.");
      })
      .finally(() => setIsLoading(false));
  }, [slug]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 space-y-6">
        <Skeleton height={32} className="w-2/3" />
        <Skeleton height={20} className="w-1/3" />
        <Skeleton height={380} className="w-full rounded-3xl" />
        <Skeleton height={200} className="w-full" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">
          {error || "Bài viết không tồn tại"}
        </h2>
        <Link to="/blogs">
          <Button variant="primary">Quay lại danh mục Blog</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Link to="/" className="hover:text-orange-600">Trang chủ</Link>
        <span>/</span>
        <Link to="/blogs" className="hover:text-orange-600">Blogs</Link>
        <span>/</span>
        <span className="text-slate-700 dark:text-slate-300 truncate max-w-xs">{post.title}</span>
      </div>

      {/* Header Info */}
      <div className="space-y-4">
        {post.category_name && (
          <Badge variant="primary" size="sm">
            {post.category_name}
          </Badge>
        )}
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-slate-100 leading-tight">
          {post.title}
        </h1>
        <div className="flex items-center gap-4 text-xs text-slate-500 pt-1">
          <span>✍️ {post.author_name || "PDUN Editorial"}</span>
          <span>•</span>
          <span>⏱️ {post.reading_time || "5 phút đọc"}</span>
          {post.created_at && (
            <>
              <span>•</span>
              <span>📅 {new Date(post.created_at).toLocaleDateString("vi-VN")}</span>
            </>
          )}
        </div>
      </div>

      {/* Featured Image */}
      {post.feature_image && (
        <div className="rounded-3xl overflow-hidden shadow-xl max-h-[480px]">
          <img
            src={post.feature_image}
            alt={post.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Article Content */}
      <article className="prose dark:prose-invert max-w-none text-slate-700 dark:text-slate-300 leading-relaxed space-y-4 text-sm sm:text-base">
        {post.content ? (
          <div
            dangerouslySetInnerHTML={{ __html: post.content }}
            className="space-y-4"
          />
        ) : (
          <p>{post.excerpt}</p>
        )}
      </article>

      {/* Footer Share & Back */}
      <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <Link to="/blogs">
          <Button variant="outline" size="sm">← Xem các bài viết khác</Button>
        </Link>
        <Link to="/photographers">
          <Button variant="primary" size="sm" className="bg-orange-600 hover:bg-orange-700 text-white font-bold">
            Tìm thợ ảnh ngay →
          </Button>
        </Link>
      </div>
    </div>
  );
};

