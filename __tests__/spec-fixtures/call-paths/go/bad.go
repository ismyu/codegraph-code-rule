// 反例 A15: Go 反模式
//
// - 全局包级变量作为 service locator
// - 接口返回具体类型（违反"接受接口，返回结构体"）
// - 字符串 error 处理切断调用追踪

package main

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
)

// ❌ 全局 service locator
var Services struct {
	DB    *sql.DB
	Cache *redis.Client
	Mail  EmailSender
}

type EmailSender interface {
	Send(to, subject, body string) error
}

// ❌ 接口返回具体类型（应该是 interface）
type OrderService struct{}

// ❌ 字符串 error，无错误类型
func (s *OrderService) GetOrder(id string) (string, error) {
	if id == "" {
		return "", errors.New("id required")
	}
	row := Services.DB.QueryRow("SELECT id FROM orders WHERE id = ?", id)
	var out string
	if err := row.Scan(&out); err != nil {
		return "", errors.New("db error") // 字符串 error
	}
	return out, nil
}

type OrderHandler struct{}

// ❌ 接口在 handler 内嵌具体类型
func (h *OrderHandler) Get(c *gin.Context) {
	id := c.Param("id")
	order, err := (&OrderService{}).GetOrder(id)
	if err != nil {
		// ❌ 吞掉原始 error 信息
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": order})
}

// ❌ 路由全部在一个文件，无 group
func main() {
	r := gin.Default()
	r.GET("/orders/:id", (&OrderHandler{}).Get)
	r.POST("/orders", (&OrderHandler{}).Create)
	r.GET("/users/:id", (&UserHandler{}).Get)
}
