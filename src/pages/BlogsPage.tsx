import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { blogService } from "../services/api";
import type { BlogPost, BlogCategory } from "../types";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { Input } from "../components/atoms/Input";

export const BlogsPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    blogService.getCategories().then((data) => {
      setCategories(Array.isArray(data) ? data : []);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    blogService
      .getPosts(activeCategory || undefined, page, 9)
      .then((res) => {
        setPosts(res.posts || []);
        setTotalPages(res.totalPages || 1);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [activeCategory, page]);

  const filteredPosts = posts.filter((p) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      p.title.toLowerCase().includes(term) ||
      (p.excerpt && p.excerpt.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-12 pb-20">
      {/* Banner */}
      <div className="relative bg-slate-900 text-white py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1800&q=85"
          alt="Máy ảnh trên bàn làm việc"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="relative max-w-4xl mx-auto text-center space-y-4">
          <Badge variant="primary" size="sm" className="bg-orange-600/80 text-white border-none">
            Cẩm Nang & Xu Hướng
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Blog Nhiếp Ảnh PDUN.FOTO
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
            Những câu chuyện phía sau ống kính, mẹo tạo dáng, kinh nghiệm chuẩn bị trang phục và cảm hứng nghệ thuật.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Category Tabs & Search */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold max-w-full">
            <button
              type="button"
              onClick={() => { setActiveCategory(""); setPage(1); }}
              className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                activeCategory === ""
                  ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm font-bold"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Tất cả bài viết
            </button>
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => { setActiveCategory(c.slug); setPage(1); }}
                className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                  activeCategory === c.slug
                    ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm font-bold"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-72">
            <Input
              placeholder="Tìm kiếm bài viết..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Blog Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton height={200} className="w-full rounded-2xl" />
                <Skeleton height={20} className="w-3/4" />
                <Skeleton height={14} className="w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <p className="text-base font-semibold">Chưa có bài viết nào trong danh mục này.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredPosts.map((post) => (
              <Link
                key={post.slug}
                to={`/blogs/${post.slug}`}
                className="group flex flex-col bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all"
              >
                <div className="h-52 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={post.feature_image || "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=600&q=80"}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    {post.category_name && (
                      <Badge variant="primary" size="sm" className="mb-2">
                        {post.category_name}
                      </Badge>
                    )}
                    <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100 group-hover:text-orange-600 transition-colors line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-2 leading-relaxed">
                      {post.excerpt || "Khám phá ngay bài viết để hiểu rõ hơn về concept và cách tạo dáng..."}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{post.author_name || "PDUN Editorial"}</span>
                    <span>{post.reading_time || "5 phút đọc"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

