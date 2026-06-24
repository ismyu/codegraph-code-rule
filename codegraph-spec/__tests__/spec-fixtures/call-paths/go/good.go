// 正例: 显式接口 + DI + 自定义 error 类型 + 路由分组
//
// "接受接口，返回结构体"（Go 惯例）

package main

import (
	"database/sql"
	"errors"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
)

// ✅ 显式接口定义（小接口原则）
type OrderRepository interface {
	FindByID(id string) (*Order, error)
}

// ✅ 接受接口
type OrderService struct {
	repo OrderRepository
}

// ✅ 返回具体结构体
type Order struct {
	ID     string
	UserID string
	Total  float64
}

// ✅ 自定义 error 类型（errors.As 可识别）
type NotFoundError struct{ Resource string }

func (e *NotFoundError) Error() string {
	return fmt.Sprintf("%s not found", e.Resource)
}

func (s *OrderService) GetOrder(id string) (*Order, error) {
	if id == "" {
		return nil, &ValidationError{Field: "id"}
	}
	return s.repo.FindByID(id)
}

// ✅ 第二个错误类型
type ValidationError struct{ Field string }

func (e *ValidationError) Error() string { return e.Field + " invalid" }

// ✅ Handler 通过构造函数注入（DI）
type OrderHandler struct {
	svc *OrderService
}

func NewOrderHandler(svc *OrderService) *OrderHandler {
	return &OrderHandler{svc: svc}
}

func (h *OrderHandler) Get(c *gin.Context) {
	id := c.Param("id")
	order, err := h.svc.GetOrder(id)
	if err != nil {
		// ✅ 错误用 errors.As 识别类型
		var notFound *NotFoundError
		if errors.As(err, &notFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		var validation *ValidationError
		if errors.As(err, &validation) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
		return
	}
	c.JSON(http.StatusOK, order)
}

// ✅ 路由用 group 分模块
func RegisterRoutes(r *gin.Engine, db *sql.DB) {
	// DI 链：repo → service → handler
	repo := &sqlOrderRepo{db: db}
	svc := &OrderService{repo: repo}
	handler := NewOrderHandler(svc)

	orders := r.Group("/orders")
	{
		orders.GET("/:id", handler.Get)
		orders.POST("", handler.Create)
	}
}

// ✅ 私有具体实现
type sqlOrderRepo struct{ db *sql.DB }

func (r *sqlOrderRepo) FindByID(id string) (*Order, error) {
	// ...
	return nil, &NotFoundError{Resource: "order"}
}
